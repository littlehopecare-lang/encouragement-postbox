/**
 * =========================================
 * ตู้ไปรษณีย์กำลังใจ - Google Apps Script Backend
 * =========================================
 * 
 * วิธีติดตั้ง:
 * 1. ไปที่ Google Drive > สร้าง Google Sheets ใหม่
 * 2. ตั้งชื่อ Sheet แรกว่า "Letters" (สำคัญ!)
 * 3. สร้าง Sheet ที่สองชื่อ "PublicMessages"
 * 4. ไปที่ Extensions > Apps Script
 * 5. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดนี้
 * 6. กด Deploy > New Deployment
 * 7. เลือก Type: Web app
 * 8. Execute as: Me
 * 9. Who has access: Anyone
 * 10. Copy Web App URL แล้วนำไปใส่ในไฟล์ script.js
 */

// ==================== CONFIGURATION ====================
const ADMIN_PASSWORD = 'admin123'; // เปลี่ยนรหัสผ่านที่นี่!

// Email Configuration
const EMAIL_CONFIG = {
  notifyEmail: 'littlehope.care@gmail.com',
  subjectPrefix: '[ตู้ไปรษณีย์กำลังใจ]',
  senderName: 'ตู้ไปรษณีย์กำลังใจ'
};

// Risk Keywords
const RISK_KEYWORDS = {
  high: ['ฆ่าตัวตาย', 'ทำร้ายตัวเอง', 'ไม่อยากมีชีวิต', 'อยากตาย', 'กรีดข้อมือ', 'ไม่อยากอยู่แล้ว'],
  medium: ['เครียดมาก', 'ร้องไห้ทุกวัน', 'ไม่ไหวแล้ว', 'ไม่มีใครเข้าใจ', 'ทนไม่ไหว', 'หมดหวัง', 'ซึมเศร้า']
};

// ==================== MAIN HANDLERS ====================

function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  const action = e.parameter.action;
  let result;
  
  try {
    switch(action) {
      case 'submitLetter':
        result = submitLetter(e.parameter);
        break;
      case 'getLetters':
        result = getLetters(e.parameter.password);
        break;
      case 'getLettersByNickname':
        result = getLettersByNickname(e.parameter.nickname);
        break;
      case 'replyLetter':
        result = replyLetter(e.parameter);
        break;
      case 'deleteLetter':
        result = deleteLetter(e.parameter);
        break;
      case 'getPublicMessages':
        result = getPublicMessages();
        break;
      case 'addPublicMessage':
        result = addPublicMessage(e.parameter);
        break;
      case 'togglePublicMessage':
        result = togglePublicMessage(e.parameter);
        break;
      case 'deletePublicMessage':
        result = deletePublicMessage(e.parameter);
        break;
      case 'getStats':
        result = getStats(e.parameter.password);
        break;
      default:
        result = { success: false, error: 'Unknown action' };
    }
  } catch(error) {
    result = { success: false, error: error.toString() };
  }
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==================== LETTER FUNCTIONS ====================

function submitLetter(params) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet) {
    // Create sheet with headers if it doesn't exist
    const newSheet = ss.insertSheet('Letters');
    newSheet.appendRow([
      'ID', 'Timestamp', 'Nickname', 'Email', 'Category', 'Feeling', 
      'Message', 'RiskLevel', 'Status', 'Reply', 'ReplyTimestamp'
    ]);
  }
  
  const lettersSheet = ss.getSheetByName('Letters');
  
  const id = Utilities.getUuid();
  const timestamp = new Date().toISOString();
  const riskLevel = detectRiskLevel(params.message);
  
  lettersSheet.appendRow([
    id,
    timestamp,
    params.nickname || '',
    params.email || '',
    params.category || '',
    params.feeling || '',
    params.message || '',
    riskLevel,
    'pending',
    '',
    ''
  ]);
  
  // Send notification email
  try {
    sendNotificationEmail({
      id: id,
      timestamp: timestamp,
      nickname: params.nickname || 'ไม่ระบุ',
      email: params.email || '',
      category: params.category || '',
      feeling: params.feeling || '',
      message: params.message || '',
      riskLevel: riskLevel
    });
  } catch(e) {
    // Log error but don't fail the submission
    Logger.log('Email notification error: ' + e.toString());
  }
  
  return { 
    success: true, 
    id: id,
    riskLevel: riskLevel
  };
}

function getLetters(password) {
  if (password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet || sheet.getLastRow() <= 1) {
    return { success: true, letters: [] };
  }
  
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues();
  const letters = data.map(row => ({
    id: row[0],
    timestamp: row[1],
    nickname: row[2],
    email: row[3],
    category: row[4],
    feeling: row[5],
    message: row[6],
    riskLevel: row[7],
    status: row[8],
    reply: row[9],
    replyTimestamp: row[10]
  }));
  
  return { success: true, letters: letters };
}

function getLettersByNickname(nickname) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet || sheet.getLastRow() <= 1) {
    return { success: true, letters: [] };
  }
  
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues();
  const letters = data
    .filter(row => row[2].toLowerCase() === nickname.toLowerCase() && row[9]) // Has reply
    .map(row => ({
      id: row[0],
      timestamp: row[1],
      nickname: row[2],
      message: row[6],
      reply: row[9],
      replyTimestamp: row[10]
    }));
  
  return { success: true, letters: letters };
}

function replyLetter(params) {
  if (params.password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet) {
    return { success: false, error: 'Sheet not found' };
  }
  
  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  let letterData = null;
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0] === params.id) {
      rowIndex = i + 1; // 1-indexed
      letterData = {
        id: data[i][0],
        nickname: data[i][2],
        email: data[i][3],
        message: data[i][6]
      };
      break;
    }
  }
  
  if (rowIndex === -1) {
    return { success: false, error: 'Letter not found' };
  }
  
  sheet.getRange(rowIndex, 9).setValue('replied');
  sheet.getRange(rowIndex, 10).setValue(params.reply);
  sheet.getRange(rowIndex, 11).setValue(new Date().toISOString());
  
  // Send reply email if user provided email
  if (letterData && letterData.email) {
    try {
      sendReplyEmail(letterData, params.reply);
    } catch(e) {
      Logger.log('Reply email error: ' + e.toString());
    }
  }
  
  return { success: true };
}

function deleteLetter(params) {
  if (params.password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet) {
    return { success: false, error: 'Sheet not found' };
  }
  
  const data = sheet.getDataRange().getValues();
  
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][0] === params.id) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  
  return { success: false, error: 'Letter not found' };
}

// ==================== PUBLIC MESSAGES ====================

function getPublicMessages() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('PublicMessages');
  
  if (!sheet) {
    sheet = ss.insertSheet('PublicMessages');
    sheet.appendRow(['ID', 'Message', 'Source', 'Active']);
    // Add default messages
    sheet.appendRow([1, 'ทุกปัญหามีทางออก อย่ายอมแพ้นะ 💚', 'team', true]);
    sheet.appendRow([2, 'วันนี้อาจหนัก แต่พรุ่งนี้จะดีขึ้น สู้ๆ!', 'team', true]);
    sheet.appendRow([3, 'เราทุกคนมีคุณค่า แม้วันนี้จะไม่เห็น', 'team', true]);
  }
  
  if (sheet.getLastRow() <= 1) {
    return { success: true, messages: [] };
  }
  
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  const messages = data
    .filter(row => row[3] === true || row[3] === 'TRUE')
    .map(row => ({
      id: row[0],
      message: row[1],
      source: row[2],
      active: row[3]
    }));
  
  return { success: true, messages: messages };
}

function addPublicMessage(params) {
  if (params.password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('PublicMessages');
  
  if (!sheet) {
    return { success: false, error: 'Sheet not found' };
  }
  
  const id = Date.now();
  sheet.appendRow([id, params.message, params.source || 'team', true]);
  
  return { success: true, id: id };
}

function togglePublicMessage(params) {
  if (params.password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('PublicMessages');
  
  if (!sheet) {
    return { success: false, error: 'Sheet not found' };
  }
  
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString() === params.id.toString()) {
      const currentValue = data[i][3];
      sheet.getRange(i + 1, 4).setValue(!currentValue);
      return { success: true };
    }
  }
  
  return { success: false, error: 'Message not found' };
}

function deletePublicMessage(params) {
  if (params.password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('PublicMessages');
  
  if (!sheet) {
    return { success: false, error: 'Sheet not found' };
  }
  
  const data = sheet.getDataRange().getValues();
  
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][0].toString() === params.id.toString()) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  
  return { success: false, error: 'Message not found' };
}

// ==================== STATISTICS ====================

function getStats(password) {
  if (password !== ADMIN_PASSWORD) {
    return { success: false, error: 'Unauthorized' };
  }
  
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Letters');
  
  if (!sheet || sheet.getLastRow() <= 1) {
    return { 
      success: true, 
      stats: {
        total: 0,
        pending: 0,
        replied: 0,
        riskHigh: 0,
        riskMedium: 0,
        riskLow: 0,
        byCategory: {},
        byFeeling: {}
      }
    };
  }
  
  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues();
  
  const stats = {
    total: data.length,
    pending: 0,
    replied: 0,
    riskHigh: 0,
    riskMedium: 0,
    riskLow: 0,
    byCategory: {},
    byFeeling: {}
  };
  
  data.forEach(row => {
    // Status
    if (row[8] === 'replied') stats.replied++;
    else stats.pending++;
    
    // Risk level
    if (row[7] === 'high') stats.riskHigh++;
    else if (row[7] === 'medium') stats.riskMedium++;
    else stats.riskLow++;
    
    // Category
    const cat = row[4] || 'other';
    stats.byCategory[cat] = (stats.byCategory[cat] || 0) + 1;
    
    // Feeling
    const feel = row[5] || 'other';
    stats.byFeeling[feel] = (stats.byFeeling[feel] || 0) + 1;
  });
  
  return { success: true, stats: stats };
}

// ==================== EMAIL FUNCTIONS ====================

/**
 * ส่งอีเมลแจ้งเตือนไปยัง Admin เมื่อมีจดหมายใหม่
 */
function sendNotificationEmail(letter) {
  const categoryLabels = {
    study: '📚 การเรียน',
    family: '👨‍👩‍👧 ครอบครัว',
    relationship: '💑 ความสัมพันธ์',
    future: '🎯 อนาคต',
    other: '💭 อื่นๆ'
  };
  
  const feelingLabels = {
    stressed: '😰 เครียด',
    tired: '😩 เหนื่อย',
    sad: '😢 ท้อ',
    lonely: '🥺 เหงา',
    confused: '😵 สับสน'
  };
  
  const riskEmoji = {
    high: '🔴 ความเสี่ยงสูง',
    medium: '🟡 ควรเฝ้าระวัง',
    low: '🟢 ปกติ'
  };
  
  const subject = `${EMAIL_CONFIG.subjectPrefix} จดหมายใหม่จาก "${letter.nickname}" ${letter.riskLevel === 'high' ? '⚠️ เสี่ยงสูง!' : ''}`;
  
  const body = `
📬 มีจดหมายใหม่เข้ามาในตู้ไปรษณีย์กำลังใจ!

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

👤 นามปากกา: ${letter.nickname}
📧 อีเมล: ${letter.email || 'ไม่ได้ระบุ'}
📂 หมวดหมู่: ${categoryLabels[letter.category] || letter.category}
💭 ความรู้สึก: ${feelingLabels[letter.feeling] || letter.feeling}
⚠️ ระดับความเสี่ยง: ${riskEmoji[letter.riskLevel]}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 ข้อความ:

${letter.message}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔗 ID: ${letter.id}
🕐 เวลา: ${new Date(letter.timestamp).toLocaleString('th-TH')}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💚 ตู้ไปรษณีย์กำลังใจ - โครงงานคุณธรรม
`;

  MailApp.sendEmail({
    to: EMAIL_CONFIG.notifyEmail,
    subject: subject,
    body: body,
    name: EMAIL_CONFIG.senderName
  });
  
  Logger.log('Notification email sent for letter: ' + letter.id);
}

/**
 * ส่งอีเมลตอบกลับไปยังผู้ส่งจดหมาย
 */
function sendReplyEmail(letter, replyText) {
  const subject = `${EMAIL_CONFIG.subjectPrefix} คำตอบสำหรับจดหมายของคุณ 💚`;
  
  const body = `
สวัสดีค่ะ/ครับ ${letter.nickname} 💚

ขอบคุณที่ไว้วางใจเล่าให้พวกเราฟัง
ทีมงานตู้ไปรษณีย์กำลังใจได้อ่านจดหมายของคุณแล้ว

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📝 จดหมายของคุณ:
"${letter.message.substring(0, 200)}${letter.message.length > 200 ? '...' : ''}"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💌 คำตอบจากทีมงาน:

${replyText}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ถ้ามีอะไรอยากระบายอีก สามารถเขียนมาหาพวกเราได้เสมอนะ
พวกเราพร้อมรับฟังเสมอค่ะ/ครับ 💚

ด้วยความห่วงใย,
ทีมงานตู้ไปรษณีย์กำลังใจ

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
หากคุณกำลังรู้สึกไม่ปลอดภัย กรุณาติดต่อสายด่วนสุขภาพจิต
📞 1323 (24 ชั่วโมง)
`;

  MailApp.sendEmail({
    to: letter.email,
    subject: subject,
    body: body,
    name: EMAIL_CONFIG.senderName,
    replyTo: EMAIL_CONFIG.notifyEmail
  });
  
  Logger.log('Reply email sent to: ' + letter.email);
}

// ==================== HELPER FUNCTIONS ====================

function detectRiskLevel(text) {
  if (!text) return 'low';
  const lowerText = text.toLowerCase();
  
  for (const keyword of RISK_KEYWORDS.high) {
    if (lowerText.includes(keyword.toLowerCase())) {
      return 'high';
    }
  }
  
  for (const keyword of RISK_KEYWORDS.medium) {
    if (lowerText.includes(keyword.toLowerCase())) {
      return 'medium';
    }
  }
  
  return 'low';
}

// ==================== TEST FUNCTION ====================
// ใช้ทดสอบว่า script ทำงานได้หรือไม่
function testScript() {
  Logger.log('Script is working!');
  Logger.log('Spreadsheet: ' + SpreadsheetApp.getActiveSpreadsheet().getName());
}
