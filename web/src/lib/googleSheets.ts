import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from './firebase';
import { Challenge, ParticipantSummary, RunLog, UserProfile } from '@/types';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export const DEFAULT_MASTER_SPREADSHEET_ID = '1A9idzL4YUDW5K56rz5bnCp0IYmei-mlrhXq6QnJAF8s';
export const DEFAULT_MASTER_SHEET_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_MASTER_SPREADSHEET_ID}/edit`;

const DAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function colIndexToLetter(index: number): string {
  let s = '';
  let n = index;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

/**
 * 2026년 100일 챌린지 구글시트와 100% 동일한 구조(수식 + 출석 매트릭스) 생성
 */
export function build2026SheetMatrix(
  challenge: Challenge,
  participants: ParticipantSummary[],
  logs: RunLog[],
  options: { useFormulas?: boolean; minRows?: number } = { useFormulas: true, minRows: 80 }
): string[][] {
  const useFormulas = options.useFormulas ?? true;
  const minRows = options.minRows ?? 80;

  let start = new Date();
  let totalDays = challenge.totalDays || 107;
  try {
    if (challenge.startDate) {
      start = parseISO(challenge.startDate);
    }
    if (challenge.startDate && challenge.endDate) {
      const diff = differenceInCalendarDays(parseISO(challenge.endDate), parseISO(challenge.startDate)) + 1;
      if (diff > 0) totalDays = diff;
    }
  } catch {
    // fallback
  }

  const rowCount = Math.max(minRows, participants.length, 10);
  const summaryRowNum = 4 + rowCount + 2; // 예: 4~83행 참가자, 84~85 빈행, 86행 '오늘 달린 러너 수'
  const lastCol = colIndexToLetter(4 + totalDays - 1);

  // 오늘 달린 러너 수 계산 (값 모드용)
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRunCount = logs.filter((l) => l.date === todayStr && l.type === 'run').length;

  const row1: string[] = [
    '오늘 달린 러너',
    '',
    useFormulas
      ? `=IFERROR(HLOOKUP(TODAY(), E2:${lastCol}${summaryRowNum}, ${summaryRowNum - 1}, FALSE), "-")`
      : String(todayRunCount),
    '',
  ];
  const row2: string[] = ['', '', '', ''];
  const row3: string[] = ['NO.', '이름', '달리기 횟수 ', '휴식 횟수'];

  const dateKeys: string[] = [];
  for (let i = 0; i < totalDays; i++) {
    const d = addDays(start, i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    dateKeys.push(`${yyyy}-${mm}-${dd}`);

    row1.push(String(totalDays - i));
    row2.push(`${d.getMonth() + 1}월 ${d.getDate()}일`);
    row3.push(DAYS_KO[d.getDay()]);
  }

  // 유저별 일자 로그 맵핑
  const userDateLogMap = new Map<string, Map<string, RunLog>>();
  logs.forEach((l) => {
    let m = userDateLogMap.get(l.userId);
    if (!m) {
      m = new Map<string, RunLog>();
      userDateLogMap.set(l.userId, m);
    }
    m.set(l.date, l);
  });

  const rows: string[][] = [row1, row2, row3];

  for (let idx = 0; idx < rowCount; idx++) {
    const sheetRowNum = 4 + idx;
    const p = participants[idx];
    const noCell = useFormulas
      ? idx === 0
        ? '1'
        : `=A${sheetRowNum - 1}+1`
      : String(idx + 1);
    const nameCell = p ? p.userName : '';
    const runsCell = useFormulas
      ? `=COUNTIF(E${sheetRowNum}:${lastCol}${sheetRowNum},"O")`
      : p
      ? String(p.totalRuns)
      : '0';
    const restsCell = useFormulas
      ? `=COUNTIF(E${sheetRowNum}:${lastCol}${sheetRowNum},"휴식")`
      : p
      ? String(p.totalRests)
      : '0';

    const row: string[] = [noCell, nameCell, runsCell, restsCell];
    const uMap = p ? userDateLogMap.get(p.userId) : undefined;

    for (let dIdx = 0; dIdx < totalDays; dIdx++) {
      const dKey = dateKeys[dIdx];
      const log = uMap?.get(dKey);
      if (log) {
        row.push(log.type === 'run' ? 'O' : '휴식');
      } else {
        row.push('');
      }
    }
    rows.push(row);
  }

  rows.push([]);
  rows.push([]);

  // 하단 '오늘 달린 러너 수' 요약 행
  const lastParticipantRow = 4 + rowCount - 1;
  const summaryRow: string[] = ['오늘 달린 러너 수', '', '', ''];
  for (let i = 0; i < totalDays; i++) {
    const col = colIndexToLetter(4 + i);
    if (useFormulas) {
      summaryRow.push(
        `=IF(COUNTA(${col}4:${col}${lastParticipantRow})=0, "", COUNTIF(${col}4:${col}${lastParticipantRow}, "O"))`
      );
    } else {
      const dKey = dateKeys[i];
      const cnt = logs.filter((l) => l.date === dKey && l.type === 'run').length;
      summaryRow.push(cnt > 0 ? String(cnt) : '');
    }
  }
  rows.push(summaryRow);

  return rows;
}

/**
 * 2026 방식 가로형 출석부 CSV 다운로드 (구글 시트에 바로 가져오기 가능, 수식 포함)
 */
export function download2026MatrixCsv(
  challenge: Challenge,
  participants: ParticipantSummary[],
  logs: RunLog[]
) {
  const matrix = build2026SheetMatrix(challenge, participants, logs, {
    useFormulas: true,
    minRows: Math.max(participants.length, 30),
  });

  const csvContent =
    '\uFEFF' +
    matrix
      .map((row) =>
        row
          .map((cell) => {
            const s = String(cell ?? '');
            if (s.includes(',') || s.includes('"') || s.includes('\n')) {
              return `"${s.replace(/"/g, '""')}"`;
            }
            return s;
          })
          .join(',')
      )
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${challenge.title}_100일출석부시트.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 캐시된 Google Sheets OAuth Access Token
let cachedSheetsAccessToken: string | null = null;

async function getGoogleSheetsAccessToken(): Promise<string> {
  if (cachedSheetsAccessToken) return cachedSheetsAccessToken;

  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/spreadsheets');
  provider.addScope('https://www.googleapis.com/auth/drive');
  provider.setCustomParameters({ prompt: 'consent' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google Sheets 접근 권한 토큰을 가져오지 못했습니다.');
  }
  cachedSheetsAccessToken = credential.accessToken;
  return credential.accessToken;
}

/**
 * 구글 시트에 운영진 이메일 목록의 편집(writer) 권한 자동 부여
 */
export async function grantSheetEditPermissions(
  spreadsheetId: string,
  adminEmails: string[],
  existingToken?: string
): Promise<void> {
  const uniqueEmails = Array.from(
    new Set(adminEmails.map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')))
  );
  if (!spreadsheetId || uniqueEmails.length === 0) return;

  const token = existingToken || (await getGoogleSheetsAccessToken());

  await Promise.allSettled(
    uniqueEmails.map((email) =>
      fetch(
        `https://www.googleapis.com/drive/v3/files/${spreadsheetId}/permissions?sendNotificationEmail=false`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'user',
            role: 'writer',
            emailAddress: email,
          }),
        }
      )
    )
  );
}

/**
 * Google Sheets REST API를 통해 2026 양식의 구글 스프레드시트를 자동 생성하거나 동기화
 */
export async function syncChallengeToGoogleSheets(
  challenge: Challenge,
  participants: ParticipantSummary[],
  logs: RunLog[],
  options: { createNewDocument?: boolean; adminEmails?: string[] } = {}
): Promise<{ spreadsheetId: string; sheetUrl: string }> {
  const token = await getGoogleSheetsAccessToken();
  const matrix = build2026SheetMatrix(challenge, participants, logs, {
    useFormulas: true,
    minRows: 80,
  });
  const totalCols = matrix[0]?.length || 111;

  let spreadsheetId = options.createNewDocument
    ? ''
    : challenge.spreadsheetId || DEFAULT_MASTER_SPREADSHEET_ID;

  // 1. 새 스프레드시트 문서 생성 요청인 경우
  if (!spreadsheetId) {
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `${challenge.title} 실시간 출석부`,
        },
        sheets: [
          {
            properties: {
              sheetId: 0,
              title: '챌린지',
              gridProperties: {
                rowCount: Math.max(100, matrix.length + 10),
                columnCount: Math.max(115, totalCols + 4),
                frozenRowCount: 3,
                frozenColumnCount: 4,
              },
            },
          },
        ],
      }),
    });

    if (!createRes.ok) {
      cachedSheetsAccessToken = null;
      const errText = await createRes.text();
      throw new Error(`구글 시트 생성 실패: ${errText}`);
    }

    const createdData = await createRes.json();
    spreadsheetId = createdData.spreadsheetId;
  } else {
    // 기존 시트 그리드 크기 확장 및 틀 고정 보장
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            updateSheetProperties: {
              properties: {
                sheetId: 0,
                title: '챌린지',
                gridProperties: {
                  rowCount: Math.max(100, matrix.length + 10),
                  columnCount: Math.max(115, totalCols + 4),
                  frozenRowCount: 3,
                  frozenColumnCount: 4,
                },
              },
              fields:
                'title,gridProperties.rowCount,gridProperties.columnCount,gridProperties.frozenRowCount,gridProperties.frozenColumnCount',
            },
          },
        ],
      }),
    });
  }

  // 2. 시트 데이터(수식 및 O/휴식) 일괄 기입 (USER_ENTERED로 수식 즉시 작동)
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      '챌린지!A1'
    )}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: '챌린지!A1',
        majorDimension: 'ROWS',
        values: matrix,
      }),
    }
  );

  if (!writeRes.ok) {
    cachedSheetsAccessToken = null;
    const errText = await writeRes.text();
    throw new Error(`구글 시트 데이터 동기화 실패: ${errText}`);
  }

  // 3. 등록된 운영진들에게 기본 편집(writer) 권한 부여
  if (options.adminEmails && options.adminEmails.length > 0) {
    await grantSheetEditPermissions(spreadsheetId, options.adminEmails, token);
  }

  const sheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  return { spreadsheetId, sheetUrl };
}

/**
 * 참가자가 출석(O/휴식)을 등록할 때 백그라운드 웹훅으로 구글 시트에 즉시 반영
 */
export async function sendSheetWebhookEvent(
  webhookUrl: string | undefined,
  payload: Record<string, any>
) {
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('Google Sheet webhook warning:', err);
  }
}

/**
 * 구글 시트 2차원 배열 데이터를 읽어 웹앱에 없는 신규 기록(O / 휴식)을 추출
 */
export function parseSheetMatrixToNewLogs(
  matrix: any[][],
  challenge: Challenge,
  existingLogs: RunLog[],
  usersList: UserProfile[] = []
): RunLog[] {
  if (!matrix || matrix.length < 4 || !challenge.startDate) return [];

  const start = parseISO(challenge.startDate);
  const row2 = matrix[1] || []; // 날짜 헤더 (예: "7월 8일")
  const totalCols = Math.max(row2.length, matrix[0]?.length || 0);

  // 열 인덱스(4=E열부터) -> YYYY-MM-DD 매핑
  const colDateMap = new Map<number, string>();
  for (let c = 4; c < totalCols; c++) {
    const d = addDays(start, c - 4);
    colDateMap.set(c, format(d, 'yyyy-MM-dd'));
  }

  // 기존 기록 빠른 조회용 키셋 (userId_date 및 userName_date 둘 다 체크하여 중복 방지)
  const existingByUidDate = new Set<string>();
  const existingByNameDate = new Set<string>();
  existingLogs.forEach((l) => {
    existingByUidDate.add(`${l.userId}_${l.date}`);
    if (l.userName) {
      existingByNameDate.add(`${l.userName.trim()}_${l.date}`);
    }
  });

  // 가입자 이름 -> UserProfile 매핑
  const userByName = new Map<string, UserProfile>();
  usersList.forEach((u) => {
    if (u.displayName) {
      userByName.set(u.displayName.trim(), u);
    }
  });

  const newLogs: RunLog[] = [];

  // 4행(index 3)부터 참가자 데이터
  for (let r = 3; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length < 2) continue;

    const rawName = String(row[1] || '').trim();
    if (!rawName || rawName === '오늘 달린 러너 수') continue;

    const matchedUser = userByName.get(rawName);
    const userId = matchedUser?.uid || `sheet_${rawName}`;
    const userDepartment = matchedUser?.department;

    for (let c = 4; c < row.length; c++) {
      const dateStr = colDateMap.get(c);
      if (!dateStr) continue;

      const cellVal = String(row[c] || '').trim();
      if (!cellVal) continue;

      const upperVal = cellVal.toUpperCase();
      let logType: 'run' | 'rest' | null = null;
      if (upperVal === 'O' || cellVal === '○' || cellVal === '0') {
        logType = 'run';
      } else if (cellVal === '휴식') {
        logType = 'rest';
      }

      if (!logType) continue;

      // 이미 웹앱에 동일 날짜 기록이 있으면 기존 상세 기록(실제 거리/페이스/응원 등) 유지
      if (
        existingByUidDate.has(`${userId}_${dateStr}`) ||
        existingByNameDate.has(`${rawName}_${dateStr}`)
      ) {
        continue;
      }

      const logId = `${challenge.id}_${userId}_${dateStr}`;
      newLogs.push({
        id: logId,
        challengeId: challenge.id,
        userId,
        userName: rawName,
        ...(userDepartment ? { userDepartment } : {}),
        date: dateStr,
        type: logType,
        ...(logType === 'run' ? { distanceKm: challenge.minDistanceKm || 4.0 } : {}),
        note: logType === 'run' ? '구글 시트 동기화' : '자유 휴식 (시트)',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  }

  return newLogs;
}

/**
 * 구글 시트에서 현재 2차원 행렬 데이터 읽어오기
 */
export async function fetchGoogleSheetMatrix(challenge: Challenge): Promise<any[][]> {
  // 1. 웹훅 URL이 등록되어 있다면 먼저 토큰 없이 GET 시도
  if (challenge.sheetWebhookUrl) {
    try {
      const res = await fetch(`${challenge.sheetWebhookUrl}?action=read_matrix`, {
        method: 'GET',
      });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.matrix)) {
          return json.matrix;
        }
      }
    } catch {
      // fallback to OAuth Sheets API
    }
  }

  const token = await getGoogleSheetsAccessToken();
  const spreadsheetId = challenge.spreadsheetId || DEFAULT_MASTER_SPREADSHEET_ID;
  const readRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
      '챌린지!A1:DZ120'
    )}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!readRes.ok) {
    cachedSheetsAccessToken = null;
    const errText = await readRes.text();
    throw new Error(`구글 시트 읽기 실패: ${errText}`);
  }

  const data = await readRes.json();
  return data.values || [];
}

/**
 * 양방향 병합 동기화 (구글 시트 수기 기록 -> 웹앱 가져오기 + 통합 최신본 -> 구글 시트 반영)
 */
export async function syncBidirectionalGoogleSheets(
  challenge: Challenge,
  existingLogs: RunLog[],
  usersList: UserProfile[],
  buildMergedParticipants: (allLogs: RunLog[]) => ParticipantSummary[],
  options: { createNewDocument?: boolean; adminEmails?: string[] } = {}
): Promise<{
  spreadsheetId: string;
  sheetUrl: string;
  importedLogs: RunLog[];
}> {
  let importedLogs: RunLog[] = [];

  // 새 문서를 만드는 경우가 아니라면, 먼저 기존 시트에서 수기 기입된 기록을 읽어와 보존/병합
  if (!options.createNewDocument) {
    try {
      const remoteMatrix = await fetchGoogleSheetMatrix(challenge);
      importedLogs = parseSheetMatrixToNewLogs(remoteMatrix, challenge, existingLogs, usersList);
    } catch (err) {
      console.warn('기존 시트 읽기 건너뜀 (신규 초기화 진행):', err);
    }
  }

  const mergedLogs = [...existingLogs, ...importedLogs];
  const mergedParticipants = buildMergedParticipants(mergedLogs);

  const { spreadsheetId, sheetUrl } = await syncChallengeToGoogleSheets(
    challenge,
    mergedParticipants,
    mergedLogs,
    options
  );

  return { spreadsheetId, sheetUrl, importedLogs };
}

/**
 * 구글 시트 [확장 프로그램 > Apps Script]에 붙여넣어 24시간 무인 자동 기입 및 양방향 읽기를 활성화하는 스크립트
 */
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('챌린지') || ss.getSheets()[0];
  var values = sheet.getDataRange().getDisplayValues();
  return ContentService.createTextOutput(JSON.stringify({ ok: true, matrix: values }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('챌린지') || ss.getSheets()[0];

    if (data.action === 'sync_matrix' && data.matrix) {
      sheet.clearContents();
      sheet.getRange(1, 1, data.matrix.length, data.matrix[0].length).setValues(data.matrix);
      return ContentService.createTextOutput('OK');
    }

    if (data.action === 'upsert_log') {
      var dayOffset = Number(data.dayIndex || 0); // 0-based
      var col = 5 + dayOffset; // E열(5)부터 1일차
      var names = sheet.getRange(4, 2, 80, 1).getValues();
      var targetRow = -1;
      var emptyRow = -1;
      for (var i = 0; i < names.length; i++) {
        var cellName = String(names[i][0] || '').trim();
        if (cellName === data.userName) {
          targetRow = 4 + i;
          break;
        }
        if (!cellName && emptyRow === -1) {
          emptyRow = 4 + i;
        }
      }
      if (targetRow === -1) {
        targetRow = emptyRow !== -1 ? emptyRow : 4;
        sheet.getRange(targetRow, 2).setValue(data.userName);
      }
      sheet.getRange(targetRow, col).setValue(data.value || '');
    }
    return ContentService.createTextOutput('OK');
  } finally {
    lock.releaseLock();
  }
}`;
