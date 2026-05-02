window.renderResidentPage = function (container, userId) {
    const resident = window.store.getResident(userId);
    if (!resident) {
        container.innerHTML = '<p>讀取使用者資料失敗</p>';
        return;
    }

    const hasBlock = !!resident.blockId;
    const block = hasBlock ? window.store.getBlocks().find(b => b.id === resident.blockId) : null;
    const stats = hasBlock ? window.store.getBlockStats(resident.blockId) : null;

    const tests = window.store.getData().waterTests.filter(t => t.residentId === userId);
    const lastTest = tests.length > 0 ? tests[tests.length - 1] : null;
    const testResultText = lastTest ? window.store.translateWillingness(lastTest.result) : '尚無試水紀錄';

    container.innerHTML = `
        <div class="grid">
            <div class="glass-card card">
                <div class="card-header">
                    <h3><i data-lucide="edit-3"></i> 意願填寫</h3>
                </div>
                <form id="willingness-form">
                    <div class="form-group">
                        <label>您的姓名</label>
                        <input type="text" value="${resident.name}" disabled>
                    </div>
                    <div class="form-group">
                        <label>身分證字號</label>
                        <input type="text" value="${resident.idNumber || '未提供'}" disabled>
                    </div>
                    <div class="form-group">
                        <label>您的身分</label>
                        <select id="identity-select">
                            <option value="owner" ${resident.identity === 'owner' ? 'selected' : ''}>所有權人</option>
                            <option value="agent" ${resident.identity === 'agent' ? 'selected' : ''}>代理人</option>
                            <option value="tenant" ${resident.identity === 'tenant' ? 'selected' : ''}>承租人</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>案名</label>
                        <input type="text" value="${resident.projectName || ''}" disabled>
                    </div>
                    <div class="form-group" style="display:flex; gap:10px;">
                        <div style="flex:1;">
                            <label>街廓</label>
                            <input type="text" value="${resident.blockName || ''}" disabled>
                        </div>
                        <div style="flex:1;">
                            <label>水系</label>
                            <input type="text" value="${resident.waterSystem || ''}" disabled>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>登記地址</label>
                        <input type="text" value="${resident.address}" disabled>
                    </div>
                    <div class="form-group">
                        <label>系統分配街廓 (顧問核定)</label>
                        <input type="text" value="${block ? block.code : '分配中'}" class="${hasBlock ? '' : 'text-warning'}" disabled>
                    </div>
                    <div class="form-group">
                        <label>廠商試水建議 (不可更改)</label>
                        <input type="text" value="${testResultText}" disabled class="text-primary font-bold" style="background-color: var(--bg-color);">
                    </div>
                    <div class="form-group">
                        <label>接管意願 (依現場環境建議為主)</label>
                        <select id="willingness-select" required>
                            <option value="none" ${(!resident.submissionDate) ? 'selected' : ''} disabled hidden>請選擇...</option>
                            <option value="front" ${(resident.submissionDate && resident.willingness === 'front') ? 'selected' : ''}>前巷接管</option>
                            <option value="back" ${(resident.submissionDate && resident.willingness === 'back') ? 'selected' : ''}>後巷接管</option>
                            <option value="side_front" ${(resident.submissionDate && resident.willingness === 'side_front') ? 'selected' : ''}>側(前)接管</option>
                            <option value="side_back" ${(resident.submissionDate && resident.willingness === 'side_back') ? 'selected' : ''}>側(後)接管</option>
                            <option value="no_opinion" ${(resident.submissionDate && resident.willingness === 'no_opinion') ? 'selected' : ''}>無意見 (依多數決)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>現場特殊地形/限制備註 (如為代理人/承租人請註記)</label>
                        <textarea id="notes-input" rows="3" placeholder="例如: 增建阻擋、高低落差...">${resident.notes || ''}</textarea>
                    </div>
                    <div class="form-group">
                        <label>上傳現場照片</label>
                        <input type="file" id="photo-input" accept="image/*">
                        <small class="text-muted">支援 GPS 定位照片</small>
                    </div>
                    <button type="submit" class="btn btn-primary">送出意願</button>
                </form>
            </div>

            <div class="glass-card card">
                <div class="card-header">
                    <h3><i data-lucide="pie-chart"></i> 街廓意願統計 ${hasBlock ? `(${block.code})` : ''}</h3>
                </div>
                ${hasBlock ? `
                    <div style="text-align: center; margin-bottom: 20px;">
                        <p class="text-muted">透明化統計，協助凝聚共識</p>
                    </div>
                    <div class="stat-bars">
                        ${renderStatBar('前巷接管', stats.front, stats.total, '#2563eb')}
                        ${renderStatBar('後巷接管', stats.back, stats.total, '#ef4444')}
                        ${renderStatBar('側前接管', stats.side_front, stats.total, '#f59e0b')}
                        ${renderStatBar('側(後)接管', stats.side_back, stats.total, '#10b981')}
                        ${renderStatBar('無意見', stats.no_opinion, stats.total, '#d946ef')}
                        ${renderStatBar('未表達', stats.unexpressed, stats.total, '#94a3b8')}
                    </div>
                    <div style="margin-top:20px; padding-top:15px; border-top:1px solid var(--card-border); text-align:right;">
                        <span class="text-sm text-muted">本街廓總戶數：<strong>${stats.total}</strong> 戶</span>
                    </div>
                ` : `
                    <div style="text-align: center; padding: 40px 20px;">
                        <i data-lucide="alert-circle" class="icon-large text-muted mb-4"></i>
                        <p class="text-muted">您的帳號尚未分配到特定街廓，暫時無法查看統計資料。</p>
                        <p class="text-sm text-muted">請稍候或聯繫施工廠商進行分配。</p>
                    </div>
                `}
            </div>
        </div>
    `;
    lucide.createIcons();

    document.getElementById('willingness-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const w = document.getElementById('willingness-select').value;
        if (!w) {
            alert('請選擇接管意願後再送出！');
            return;
        }
        let n = document.getElementById('notes-input').value;
        const identity = document.getElementById('identity-select').value;

        // Auto-annotation for Agent/Tenant
        if (identity === 'agent' && !n.includes('[代理人]')) {
            n = `[代理人] ${n}`;
        } else if (identity === 'tenant' && !n.includes('[承租人]')) {
            n = `[承租人] ${n}`;
        }

        const photoFile = document.getElementById('photo-input').files[0];

        let photoData = resident.photo || null;
        if (photoFile) {
            photoData = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = (e) => resolve(e.target.result);
                reader.readAsDataURL(photoFile);
            });
        }

        window.store.updateResident(userId, {
            identity: identity,
            willingness: w,
            notes: n,
            photo: photoData,
            submissionDate: new Date().toISOString()
        });

        alert('意願與照片已成功送出！');
        window.renderResidentPage(container, userId); // re-render
    });
};

function renderStatBar(label, count, total, color) {
    if (total === 0) total = 1;
    const percent = Math.round((count / total) * 100);
    return `
        <div style="margin-bottom: 15px;">
            <div style="display: flex; justify-content: space-between; font-size: 0.9rem; margin-bottom: 5px;">
                <span>${label}</span>
                <span>${count} 戶 (${percent}%)</span>
            </div>
            <div style="width: 100%; height: 8px; background: #eee; border-radius: 4px; overflow: hidden;">
                <div style="width: ${percent}%; height: 100%; background: ${color}; transition: width 0.5s ease;"></div>
            </div>
        </div>
    `;
}
