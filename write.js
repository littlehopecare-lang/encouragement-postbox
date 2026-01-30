/**
 * write.js - Letter Submission Logic
 * Connected to Google Apps Script API
 */

document.addEventListener('DOMContentLoaded', () => {
    // Configuration - fallback values if config.js not loaded
    const API_URL = (typeof CONFIG !== 'undefined' && CONFIG.API_URL) ? CONFIG.API_URL : null;
    const STORAGE_KEY = 'mailbox_letters';

    const RISK_KEYWORDS = {
        high: ['ฆ่าตัวตาย', 'ทำร้ายตัวเอง', 'ไม่อยากมีชีวิต', 'อยากตาย', 'กรีดข้อมือ', 'ไม่อยากอยู่แล้ว'],
        medium: ['เครียดมาก', 'ร้องไห้ทุกวัน', 'ไม่ไหวแล้ว', 'ไม่มีใครเข้าใจ', 'ทนไม่ไหว', 'หมดหวัง', 'ซึมเศร้า']
    };

    // Views
    const views = {
        write: document.getElementById('view-write'),
        sending: document.getElementById('view-sending'),
        success: document.getElementById('view-success')
    };

    function switchView(viewName) {
        Object.values(views).forEach(v => {
            if (v) v.classList.remove('active');
        });
        if (views[viewName]) {
            views[viewName].classList.add('active');
        }
    }

    function detectRiskLevel(text) {
        const lowerText = text.toLowerCase();
        for (const keyword of RISK_KEYWORDS.high) {
            if (lowerText.includes(keyword.toLowerCase())) return 'high';
        }
        for (const keyword of RISK_KEYWORDS.medium) {
            if (lowerText.includes(keyword.toLowerCase())) return 'medium';
        }
        return 'low';
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    // Local Storage Functions (fallback)
    function getLetters() {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    }

    function saveLetters(letters) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(letters));
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // API Functions
    async function submitLetterToAPI(data) {
        if (!API_URL || API_URL === 'YOUR_WEB_APP_URL_HERE') {
            // Fallback to localStorage if API not configured
            return null;
        }

        const params = new URLSearchParams({
            action: 'submitLetter',
            nickname: data.nickname,
            email: data.email || '',
            category: data.category,
            feeling: data.feeling,
            message: data.message
        });

        try {
            const response = await fetch(`${API_URL}?${params.toString()}`, {
                method: 'GET',
                mode: 'cors'
            });
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            return null;
        }
    }

    // Risk Banner
    const riskBanner = document.getElementById('risk-banner');
    const messageInput = document.getElementById('message');

    if (messageInput) {
        messageInput.addEventListener('input', () => {
            const riskLevel = detectRiskLevel(messageInput.value);
            if (riskLevel === 'high') {
                riskBanner.classList.add('show');
            } else {
                riskBanner.classList.remove('show');
            }
        });
    }

    // Form Submission
    const letterForm = document.getElementById('letter-form');
    if (letterForm) {
        letterForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nickname = document.getElementById('nickname').value.trim();
            const email = document.getElementById('email').value.trim();
            const category = document.getElementById('category').value;
            const feeling = document.querySelector('input[name="feeling"]:checked')?.value;
            const message = document.getElementById('message').value.trim();

            if (!nickname || !category || !feeling || !message) {
                alert('กรุณากรอกข้อมูลให้ครบถ้วน');
                return;
            }

            const riskLevel = detectRiskLevel(message);

            // Show sending animation
            switchView('sending');

            // Try API first, then fallback to localStorage
            const letterData = {
                nickname,
                email: email || null,
                category,
                feeling,
                message,
                riskLevel
            };

            const apiResult = await submitLetterToAPI(letterData);

            if (apiResult && apiResult.success) {
                // API submission successful
                console.log('Letter submitted via API:', apiResult.id);
            } else {
                // Fallback to localStorage
                const letters = getLetters();
                const newLetter = {
                    id: generateId(),
                    timestamp: new Date().toISOString(),
                    ...letterData,
                    status: 'pending',
                    reply: null,
                    replyTimestamp: null
                };
                letters.push(newLetter);
                saveLetters(letters);
                console.log('Letter saved to localStorage (API unavailable)');
            }

            // Reset form
            letterForm.reset();
            riskBanner.classList.remove('show');

            // Show success
            const successNickname = document.getElementById('success-nickname');
            if (successNickname) {
                successNickname.innerHTML = `<strong style="color:var(--primary);">${escapeHtml(nickname)}</strong>`;
            }
            switchView('success');
        });
    }
});
