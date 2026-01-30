/**
 * admin.js - Admin Dashboard Logic
 * Connected to Google Apps Script API
 */

document.addEventListener('DOMContentLoaded', () => {
    // Configuration - get from config.js or use defaults
    const API_URL = (typeof CONFIG !== 'undefined' && CONFIG.API_URL) ? CONFIG.API_URL : null;
    const ADMIN_PASSWORD = (typeof CONFIG !== 'undefined' && CONFIG.ADMIN_PASSWORD) ? CONFIG.ADMIN_PASSWORD : 'admin123';

    const STORAGE_KEYS = {
        LETTERS: 'mailbox_letters',
        PUBLIC: 'mailbox_public'
    };

    const LABELS = {
        category: {
            study: '📚 การเรียน',
            family: '👨‍👩‍👧 ครอบครัว',
            relationship: '💑 ความสัมพันธ์',
            future: '🎯 อนาคต',
            other: '💭 อื่นๆ'
        },
        feeling: {
            stressed: '😰 เครียด',
            tired: '😩 เหนื่อย',
            sad: '😢 ท้อ',
            lonely: '🥺 เหงา',
            confused: '😵 สับสน'
        }
    };

    // Views
    const loginView = document.getElementById('view-login');
    const dashboardView = document.getElementById('view-dashboard');

    function showDashboard() {
        loginView.classList.remove('active');
        dashboardView.classList.add('active');
        renderDashboard();
    }

    // ==================== API FUNCTIONS ====================
    async function apiCall(action, params = {}) {
        if (!API_URL || API_URL === 'YOUR_WEB_APP_URL_HERE') {
            return null;
        }

        const urlParams = new URLSearchParams({ action, ...params });

        try {
            const response = await fetch(`${API_URL}?${urlParams.toString()}`, {
                method: 'GET',
                mode: 'cors'
            });
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            return null;
        }
    }

    async function getLettersFromAPI() {
        const result = await apiCall('getLetters', { password: ADMIN_PASSWORD });
        if (result && result.success) {
            return result.letters;
        }
        return null;
    }

    async function replyLetterAPI(id, reply) {
        return await apiCall('replyLetter', { id, reply, password: ADMIN_PASSWORD });
    }

    async function deleteLetterAPI(id) {
        return await apiCall('deleteLetter', { id, password: ADMIN_PASSWORD });
    }

    // ==================== LOCAL STORAGE FUNCTIONS ====================
    function getLettersLocal() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.LETTERS) || '[]');
    }

    function saveLettersLocal(letters) {
        localStorage.setItem(STORAGE_KEYS.LETTERS, JSON.stringify(letters));
    }

    // Combined getter - tries API first, fallback to localStorage
    async function getLetters() {
        const apiLetters = await getLettersFromAPI();
        if (apiLetters !== null) {
            console.log('Letters loaded from API');
            return apiLetters;
        }
        console.log('Letters loaded from localStorage (API unavailable)');
        return getLettersLocal();
    }

    function getPublicMessages() {
        const stored = localStorage.getItem(STORAGE_KEYS.PUBLIC);
        if (stored) return JSON.parse(stored);
        return [
            { id: 1, message: 'ทุกปัญหามีทางออก อย่ายอมแพ้นะ 💚', source: 'team', active: true },
            { id: 2, message: 'วันนี้อาจหนัก แต่พรุ่งนี้จะดีขึ้น สู้ๆ!', source: 'team', active: true },
            { id: 3, message: 'เราทุกคนมีคุณค่า แม้วันนี้จะไม่เห็น', source: 'team', active: true }
        ];
    }

    function savePublicMessages(messages) {
        localStorage.setItem(STORAGE_KEYS.PUBLIC, JSON.stringify(messages));
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatDate(isoString) {
        const date = new Date(isoString);
        return date.toLocaleString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Login
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const password = document.getElementById('admin-password').value;
            if (password === ADMIN_PASSWORD) {
                showDashboard();
            } else {
                alert('รหัสผ่านไม่ถูกต้อง');
            }
        });
    }

    // Render Dashboard
    async function renderDashboard() {
        const letters = await getLetters();

        // Stats
        document.getElementById('stat-total').textContent = letters.length;
        document.getElementById('stat-pending').textContent = letters.filter(l => l.status === 'pending').length;
        document.getElementById('stat-risk-high').textContent = letters.filter(l => l.riskLevel === 'high').length;
        document.getElementById('stat-risk-medium').textContent = letters.filter(l => l.riskLevel === 'medium').length;

        // Charts
        renderCategoryChart(letters);
        renderFeelingChart(letters);

        // Letters
        renderLetters(letters, currentFilter);

        // Public Messages
        renderPublicMessages();
    }

    function renderCategoryChart(letters) {
        const container = document.getElementById('category-bars');
        if (!container) return;

        const counts = {};
        letters.forEach(l => {
            const cat = l.category || 'other';
            counts[cat] = (counts[cat] || 0) + 1;
        });

        const total = letters.length || 1;
        const html = Object.keys(LABELS.category).map(key => {
            const count = counts[key] || 0;
            const percent = Math.round((count / total) * 100);
            return `
                <div class="chart-bar">
                    <div class="chart-bar-label">${LABELS.category[key]}</div>
                    <div class="chart-bar-track">
                        <div class="chart-bar-fill" style="width: ${percent}%">${count}</div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html || '<p class="text-muted">ยังไม่มีข้อมูล</p>';
    }

    function renderFeelingChart(letters) {
        const container = document.getElementById('feeling-bars');
        if (!container) return;

        const counts = {};
        letters.forEach(l => {
            const feel = l.feeling || 'other';
            counts[feel] = (counts[feel] || 0) + 1;
        });

        const total = letters.length || 1;
        const html = Object.keys(LABELS.feeling).map(key => {
            const count = counts[key] || 0;
            const percent = Math.round((count / total) * 100);
            return `
                <div class="chart-bar">
                    <div class="chart-bar-label">${LABELS.feeling[key]}</div>
                    <div class="chart-bar-track">
                        <div class="chart-bar-fill" style="width: ${percent}%">${count}</div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html || '<p class="text-muted">ยังไม่มีข้อมูล</p>';
    }

    // Render Letters
    let currentFilter = 'all';

    function renderLetters(letters, filter) {
        const container = document.getElementById('letters-container');
        if (!container) return;

        let filtered = [...letters].reverse();

        if (filter === 'pending') {
            filtered = filtered.filter(l => l.status === 'pending');
        } else if (filter === 'high') {
            filtered = filtered.filter(l => l.riskLevel === 'high');
        } else if (filter === 'medium') {
            filtered = filtered.filter(l => l.riskLevel === 'medium');
        }

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="grid-column: 1/-1;">
                    <div class="icon">📭</div>
                    <p>ไม่มีจดหมาย${filter !== 'all' ? 'ในหมวดนี้' : ''}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(letter => {
            const riskClass = letter.riskLevel === 'high' ? 'risk-high' : (letter.riskLevel === 'medium' ? 'risk-medium' : '');
            const riskBadge = {
                high: '<span class="badge badge-risk-high">🔴 ความเสี่ยงสูง</span>',
                medium: '<span class="badge badge-risk-medium">🟡 ควรเฝ้าระวัง</span>',
                low: '<span class="badge badge-risk-low">🟢 ปกติ</span>'
            }[letter.riskLevel];

            const statusBadge = letter.status === 'replied'
                ? '<span class="badge badge-replied">✓ ตอบแล้ว</span>'
                : '<span class="badge badge-pending">⏳ รอตอบ</span>';

            return `
                <div class="letter-card ${riskClass}">
                    <div class="letter-header">
                        <div class="letter-nickname">${escapeHtml(letter.nickname)}</div>
                        <div class="letter-time">${formatDate(letter.timestamp)}</div>
                    </div>
                    <div class="letter-tags">
                        ${riskBadge}
                        ${statusBadge}
                        <span class="badge" style="background:#F5F5F5;">${LABELS.category[letter.category] || letter.category}</span>
                        <span class="badge" style="background:#F5F5F5;">${LABELS.feeling[letter.feeling] || letter.feeling}</span>
                    </div>
                    ${letter.email ? `<div class="letter-email">📧 ${escapeHtml(letter.email)}</div>` : ''}
                    <div class="letter-message">${escapeHtml(letter.message)}</div>
                    ${letter.reply ? `
                        <div class="letter-reply-box">
                            <div style="font-size:0.75rem; color:var(--primary-dark); font-weight:600; margin-bottom:0.25rem;">
                                คำตอบของคุณ (${formatDate(letter.replyTimestamp)})
                            </div>
                            <div style="font-size:0.9rem;">${escapeHtml(letter.reply)}</div>
                        </div>
                    ` : ''}
                    <div class="letter-actions">
                        ${!letter.reply ? `<button class="action-btn action-btn-reply" data-id="${letter.id}">✍️ ตอบกลับ</button>` : ''}
                        <button class="action-btn action-btn-delete" data-id="${letter.id}">🗑️ ลบ</button>
                    </div>
                </div>
            `;
        }).join('');

        // Event Listeners
        container.querySelectorAll('.action-btn-reply').forEach(btn => {
            btn.addEventListener('click', () => openReplyModal(btn.dataset.id));
        });

        container.querySelectorAll('.action-btn-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                if (confirm('ต้องการลบข้อความนี้?')) {
                    deleteLetter(btn.dataset.id);
                }
            });
        });
    }

    // Filter Buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            const letters = await getLetters();
            renderLetters(letters, currentFilter);
        });
    });

    async function deleteLetter(id) {
        // Try API first
        const apiResult = await deleteLetterAPI(id);
        if (apiResult && apiResult.success) {
            console.log('Letter deleted via API');
        } else {
            // Fallback to localStorage
            const letters = getLettersLocal().filter(l => l.id !== id);
            saveLettersLocal(letters);
        }
        renderDashboard();
    }

    // Reply Modal
    const replyModal = document.getElementById('reply-modal');
    let currentReplyId = null;
    let cachedLetters = [];

    async function openReplyModal(id) {
        const letters = await getLetters();
        cachedLetters = letters;
        const letter = letters.find(l => l.id === id);
        if (!letter) return;

        currentReplyId = id;
        document.getElementById('reply-nickname').textContent = letter.nickname;
        document.getElementById('reply-original').textContent = letter.message;
        document.getElementById('reply-text').value = '';
        replyModal.classList.add('active');
    }

    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', () => {
            replyModal.classList.remove('active');
            document.getElementById('public-modal').classList.remove('active');
        });
    });

    document.getElementById('send-reply-btn')?.addEventListener('click', async () => {
        const replyText = document.getElementById('reply-text').value.trim();
        if (!replyText) {
            alert('กรุณาเขียนข้อความตอบกลับ');
            return;
        }

        // Try API first
        const apiResult = await replyLetterAPI(currentReplyId, replyText);
        if (apiResult && apiResult.success) {
            console.log('Reply sent via API (email will be sent if user provided email)');
        } else {
            // Fallback to localStorage
            const letters = getLettersLocal();
            const index = letters.findIndex(l => l.id === currentReplyId);
            if (index !== -1) {
                letters[index].reply = replyText;
                letters[index].replyTimestamp = new Date().toISOString();
                letters[index].status = 'replied';
                saveLettersLocal(letters);
            }
        }

        replyModal.classList.remove('active');
        currentReplyId = null;
        renderDashboard();
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;

            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(`tab-${tabName}`)?.classList.add('active');
        });
    });

    // Public Messages
    function renderPublicMessages() {
        const container = document.getElementById('public-container');
        if (!container) return;

        const messages = getPublicMessages();

        if (messages.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>ยังไม่มีข้อความ</p></div>';
            return;
        }

        container.innerHTML = messages.map(m => `
            <div class="letter-preview" style="margin-bottom:0.75rem; opacity:${m.active ? 1 : 0.5};">
                <div class="content">${escapeHtml(m.message)}</div>
                <div style="font-size:0.8rem; color:var(--text-muted); margin-top:0.5rem;">
                    ${m.source === 'team' ? 'ทีมงาน' : 'คัดจากคำตอบ'}
                </div>
                <div style="display:flex; gap:0.5rem; margin-top:0.75rem;">
                    <button class="btn btn-outline toggle-public" data-id="${m.id}" style="flex:1; padding:8px;">
                        ${m.active ? '🙈 ซ่อน' : '👁️ แสดง'}
                    </button>
                    <button class="btn btn-outline delete-public" data-id="${m.id}" style="padding:8px; color:var(--danger);">🗑️</button>
                </div>
            </div>
        `).join('');

        container.querySelectorAll('.toggle-public').forEach(btn => {
            btn.addEventListener('click', () => {
                const messages = getPublicMessages();
                const msg = messages.find(m => m.id === parseInt(btn.dataset.id));
                if (msg) {
                    msg.active = !msg.active;
                    savePublicMessages(messages);
                    renderPublicMessages();
                }
            });
        });

        container.querySelectorAll('.delete-public').forEach(btn => {
            btn.addEventListener('click', () => {
                if (confirm('ต้องการลบข้อความนี้?')) {
                    const messages = getPublicMessages().filter(m => m.id !== parseInt(btn.dataset.id));
                    savePublicMessages(messages);
                    renderPublicMessages();
                }
            });
        });
    }

    // Add Public Message
    const publicModal = document.getElementById('public-modal');

    document.getElementById('add-public-btn')?.addEventListener('click', () => {
        document.getElementById('public-text').value = '';
        publicModal.classList.add('active');
    });

    document.getElementById('save-public-btn')?.addEventListener('click', () => {
        const message = document.getElementById('public-text').value.trim();
        const source = document.getElementById('public-source').value;

        if (!message) {
            alert('กรุณาเขียนข้อความ');
            return;
        }

        const messages = getPublicMessages();
        messages.push({
            id: Date.now(),
            message,
            source,
            active: true
        });
        savePublicMessages(messages);

        publicModal.classList.remove('active');
        renderPublicMessages();
    });

    // Export CSV
    document.getElementById('export-btn')?.addEventListener('click', () => {
        const letters = getLetters();
        if (letters.length === 0) {
            alert('ไม่มีข้อมูลให้ดาวน์โหลด');
            return;
        }

        let csv = '\uFEFF'; // BOM for UTF-8
        csv += 'ID,วันที่,นามปากกา,อีเมล,หมวดหมู่,ความรู้สึก,ข้อความ,ระดับความเสี่ยง,สถานะ,คำตอบ,วันที่ตอบ\n';

        letters.forEach(l => {
            const row = [
                l.id,
                `"${l.timestamp}"`,
                `"${l.nickname}"`,
                `"${l.email || ''}"`,
                `"${LABELS.category[l.category] || l.category}"`,
                `"${LABELS.feeling[l.feeling] || l.feeling}"`,
                `"${l.message.replace(/"/g, '""').replace(/\n/g, ' ')}"`,
                `"${l.riskLevel}"`,
                `"${l.status}"`,
                `"${l.reply ? l.reply.replace(/"/g, '""').replace(/\n/g, ' ') : ''}"`,
                `"${l.replyTimestamp || ''}"`
            ].join(',');
            csv += row + '\n';
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `mailbox_data_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    });
});
