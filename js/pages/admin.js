window.renderAdminPage = function(container) {
    const blocks = window.store.getBlocks();
    
    let html = `
        <div class="grid" style="grid-template-columns: 1fr 2fr;">
            <div class="glass-card card">
                <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; gap: 10px; flex-wrap: wrap;">
                    <h3 style="white-space: nowrap;"><i data-lucide="plus-circle"></i> 街廓管理</h3>
                    <div style="display:flex; gap:8px; align-items:center;">
                        <input type="text" id="import-project-name" class="form-control" placeholder="輸入案名以匯入" style="width:140px; font-size:0.8rem; padding:4px 8px;">
                        <button class="btn btn-outline btn-sm" id="excel-import-btn" title="根據 Excel 自動建立街廓與住戶">
                            <i data-lucide="file-up"></i> Excel 匯入
                        </button>
                        <input type="file" id="excel-file-input" style="display:none;" accept=".xlsx, .xls">
                    </div>
                </div>
                <form id="block-form">
                    <input type="hidden" id="edit-block-id">
                    <div class="form-group">
                        <label>案名 (Project Name)</label>
                        <input type="text" id="b-project" required placeholder="例如: 台中市污水工程">
                    </div>
                    <div class="form-group">
                        <label>街廓名稱</label>
                        <input type="text" id="b-blockName" required placeholder="例如: A區">
                    </div>
                    <div class="form-group">
                        <label>所屬水系</label>
                        <input type="text" id="b-waterSystem" required placeholder="例如: 柳川水系">
                    </div>
                    <div class="form-group">
                        <label>行政區域</label>
                        <input type="text" id="b-district" required placeholder="例如: 台中市西區">
                    </div>
                    <div class="form-group" style="display:flex; gap:10px;">
                        <div style="flex:1;">
                            <label>緯度 (Lat)</label>
                            <input type="number" step="any" id="b-lat" required placeholder="24.149...">
                        </div>
                        <div style="flex:1;">
                            <label>經度 (Lng)</label>
                            <input type="number" step="any" id="b-lng" required placeholder="120.652...">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>總戶數 (預期數)</label>
                        <input type="number" id="b-total" required placeholder="例如: 42">
                    </div>
                    <div style="display:flex; gap:10px; margin-top: 20px;">
                        <button type="submit" class="btn btn-primary" style="flex:1;">儲存街廓</button>
                        <button type="button" class="btn btn-outline" id="b-cancel" style="display:none; flex:1;">取消</button>
                    </div>
                </form>
            </div>

            <div class="glass-card card">
                <div class="card-header" style="display:flex; justify-content:space-between; align-items:center;">
                    <h3><i data-lucide="map-pin"></i> 已建立之街廓清單</h3>
                    <button class="btn btn-outline btn-sm" id="batch-delete-blocks" style="color:var(--danger); border-color:var(--danger); display:none;">
                        <i data-lucide="trash-2"></i> 批次刪除所選
                    </button>
                </div>
                <div style="overflow-x: auto; max-height: calc(100vh - 250px); overflow-y: auto;">
                    <table>
                        <thead>
                            <tr>
                                <th style="width:40px;"><input type="checkbox" id="select-all-blocks"></th>
                                <th>案名</th>
                                <th>街廓</th>
                                <th>水系</th>
                                <th>總戶數</th>
                                <th>座標</th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${blocks.map(b => `
                                <tr>
                                    <td><input type="checkbox" class="block-checkbox" data-id="${b.id}"></td>
                                    <td>${b.projectName || ''}</td>
                                    <td><strong>${b.blockName || ''}</strong></td>
                                    <td>${b.waterSystem || ''}</td>
                                    <td>${b.totalHouseholds || 0}</td>
                                    <td>
                                        <a href="https://www.google.com/maps?q=${b.lat},${b.lng}" target="_blank" class="text-primary" style="font-size:0.85rem; text-decoration:none;">
                                            <i data-lucide="map-pin" style="width:14px; height:14px; vertical-align:middle;"></i> ${b.lat}, ${b.lng}
                                        </a>
                                    </td>
                                    <td style="display:flex; gap:10px;">
                                        <button class="icon-btn edit-block-btn" data-id="${b.id}" title="編輯">
                                            <i data-lucide="edit-2"></i>
                                        </button>
                                        <button class="icon-btn delete-block-btn" data-id="${b.id}" title="刪除" style="color:var(--danger);">
                                            <i data-lucide="trash-2"></i>
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                            ${blocks.length === 0 ? '<tr><td colspan="7" style="text-align:center;">無資料</td></tr>' : ''}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
    container.innerHTML = html;
    lucide.createIcons();

    // Excel Import Logic
    const importBtn = document.getElementById('excel-import-btn');
    const fileInput = document.getElementById('excel-file-input');
    
    if (importBtn && fileInput) {
        importBtn.onclick = () => fileInput.click();
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            const reader = new FileReader();
            reader.onload = (event) => {
                const data = new Uint8Array(event.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                
                const projectName = document.getElementById('import-project-name').value.trim();
                if (!projectName) {
                    alert("請先輸入『案名』，再進行匯入！");
                    fileInput.value = "";
                    return;
                }
                
                // Overwrite: Clear existing data for THIS specific project name
                let allData = window.store.getData();
                allData.blocks = allData.blocks.filter(b => b.projectName !== projectName);
                allData.residents = allData.residents.filter(r => r.projectName !== projectName);

                const newBlocks = [];
                let totalBlocksCreated = 0;
                
                workbook.SheetNames.forEach(sheetName => {
                    const sheet = workbook.Sheets[sheetName];
                    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
                    
                    const blockName = sheetName.trim();
                    
                    // 1. Find the "總戶數" row index
                    let totalRowIdx = -1;
                    for (let i = 0; i < 10; i++) {
                        if (rows[i] && rows[i].some(cell => String(cell).includes("總戶數"))) {
                            totalRowIdx = i;
                            break;
                        }
                    }
                    
                    if (totalRowIdx === -1) return; // Summary table not found
                    
                    // 2. Identify Water System IDs and their corresponding counts
                    // Usually Water System IDs are a few rows above the "總戶數" row
                    let idRowIdx = -1;
                    for (let i = 0; i < totalRowIdx; i++) {
                        // Check for pattern like "29-1", "30-2" in the first 10 rows
                        if (rows[i] && rows[i].some(cell => /^\d+-\d+$/.test(String(cell)))) {
                            idRowIdx = i;
                            break;
                        }
                    }
                    
                    if (idRowIdx === -1) idRowIdx = totalRowIdx - 5; // Fallback to common offset if pattern not found
                    if (idRowIdx < 0) idRowIdx = 0;

                    const idRow = rows[idRowIdx];
                    const totalRow = rows[totalRowIdx];
                    
                    if (!idRow || !totalRow) return;

                    // 3. Loop through columns to find matching ID and Count
                    totalRow.forEach((cell, colIdx) => {
                        const count = parseInt(cell);
                        const waterID = String(idRow[colIdx] || "").trim();
                        
                        // Valid if count is a number and waterID looks like an ID (e.g. 29-1)
                        if (!isNaN(count) && count > 0 && /^\d+-\d+$/.test(waterID)) {
                            newBlocks.push({
                                id: 'b_' + Math.random().toString(36).substr(2, 9),
                                projectName,
                                blockName,
                                waterSystem: waterID,
                                district: "台中市南屯區",
                                code: blockName,
                                lat: 24.149,
                                lng: 120.652,
                                totalHouseholds: count
                            });
                            totalBlocksCreated++;
                        }
                    });
                });
                
                // Single Batch Save (Faster, no freezing)
                allData.blocks = [...allData.blocks, ...newBlocks];
                window.store.saveData(allData);
                
                alert(`匯入完成！\n已覆蓋舊有資料，根據 Excel 建立了 ${totalBlocksCreated} 個街廓/水系組合。`);
                window.renderAdminPage(container);
            };
            reader.readAsArrayBuffer(file);
        };
    }

    document.getElementById('block-form').onsubmit = (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-block-id').value;
        const blockData = {
            projectName: document.getElementById('b-project').value,
            blockName: document.getElementById('b-blockName').value,
            waterSystem: document.getElementById('b-waterSystem').value,
            district: document.getElementById('b-district').value,
            code: document.getElementById('b-blockName').value,
            lat: parseFloat(document.getElementById('b-lat').value),
            lng: parseFloat(document.getElementById('b-lng').value),
            totalHouseholds: parseInt(document.getElementById('b-total').value) || 0
        };
        
        if (id) {
            window.store.updateBlock(id, blockData);
        } else {
            window.store.addBlock(blockData);
        }
        
        window.renderAdminPage(container);
    };

    document.querySelectorAll('.edit-block-btn').forEach(btn => {
        btn.onclick = () => {
            const b = window.store.getBlocks().find(x => x.id === btn.dataset.id);
            if (b) {
                document.getElementById('edit-block-id').value = b.id;
                document.getElementById('b-project').value = b.projectName || '';
                document.getElementById('b-blockName').value = b.blockName || '';
                document.getElementById('b-waterSystem').value = b.waterSystem || '';
                document.getElementById('b-district').value = b.district;
                document.getElementById('b-lat').value = b.lat;
                document.getElementById('b-lng').value = b.lng;
                document.getElementById('b-total').value = b.totalHouseholds || 0;
                document.getElementById('b-cancel').style.display = 'block';
                document.getElementById('block-form').scrollIntoView({ behavior: 'smooth' });
            }
        };
    });

    document.querySelectorAll('.delete-block-btn').forEach(btn => {
        btn.onclick = () => {
            if (confirm('確定要刪除此街廓嗎？這將會取消該街廓所有住戶的分配。')) {
                window.store.deleteBlock(btn.dataset.id);
                window.renderAdminPage(container);
            }
        };
    });

    // Batch Delete Logic
    const selectAllBtn = document.getElementById('select-all-blocks');
    const blockCheckboxes = document.querySelectorAll('.block-checkbox');
    const batchDeleteBtn = document.getElementById('batch-delete-blocks');

    const updateBatchBtnVisibility = () => {
        const checkedCount = document.querySelectorAll('.block-checkbox:checked').length;
        batchDeleteBtn.style.display = checkedCount > 0 ? 'flex' : 'none';
        if (selectAllBtn) selectAllBtn.checked = checkedCount === blockCheckboxes.length && blockCheckboxes.length > 0;
    };

    if (selectAllBtn) {
        selectAllBtn.onchange = () => {
            blockCheckboxes.forEach(cb => cb.checked = selectAllBtn.checked);
            updateBatchBtnVisibility();
        };
    }

    blockCheckboxes.forEach(cb => {
        cb.onchange = updateBatchBtnVisibility;
    });

    if (batchDeleteBtn) {
        batchDeleteBtn.onclick = () => {
            const selectedIds = Array.from(document.querySelectorAll('.block-checkbox:checked')).map(cb => cb.dataset.id);
            if (selectedIds.length === 0) return;
            
            if (confirm(`確定要刪除這 ${selectedIds.length} 個街廓嗎？\n這將會取消相關住戶的所有分配。`)) {
                selectedIds.forEach(id => window.store.deleteBlock(id));
                alert('批次刪除完成');
                window.renderAdminPage(container);
            }
        };
    }

    document.getElementById('b-cancel').onclick = () => {
        document.getElementById('block-form').reset();
        document.getElementById('edit-block-id').value = '';
        document.getElementById('b-cancel').style.display = 'none';
    };
};

window.renderAdminAccountsPage = function(container) {
    const pendingUsers = window.store.getPendingUsers();
    const allUsers = window.store.getUsers();
    const allResidents = window.store.getResidents();
    const cloudUrl = window.store.getCloudUrl();
    
    let html = `
        <div class="p-6">
            <div class="glass-card card mb-6">
                <div class="card-header">
                    <h3><i data-lucide="cloud-lightning"></i> 雲端資料同步設定</h3>
                </div>
                <div class="p-4">
                    <p class="text-sm text-muted mb-4">設定 Google Apps Script 網址後，系統將自動將資料同步至雲端試算表。</p>
                    <div class="form-group">
                        <label>Google Apps Script API 網址</label>
                        <div style="display:flex; gap:10px;">
                            <input type="text" id="cloud-url-input" class="form-control" placeholder="https://script.google.com/macros/s/.../exec" value="${cloudUrl}" style="flex:1;">
                            <button class="btn btn-primary" id="save-cloud-url-btn">儲存並上傳同步</button>
                        </div>
                    </div>
                    <div style="display:flex; gap:10px; margin-top:10px;">
                        <button class="btn btn-outline btn-sm" id="download-cloud-btn">從雲端下載並覆蓋本地</button>
                        <span id="sync-status" class="text-sm" style="margin-left:auto; align-self:center;"></span>
                    </div>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;" class="mb-4">
                <h3><i data-lucide="shield-check"></i> 權限審核中</h3>
            </div>
            
            <h4 class="mt-4 mb-2">待審核申請 (${pendingUsers.length})</h4>
            <div style="overflow-x: auto;" class="mb-6">
                <table>
                    <thead>
                        <tr>
                            <th>申請身分</th>
                            <th>帳號</th>
                            <th>姓名</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pendingUsers.map(u => `
                            <tr>
                                <td>${u.role === 'contractor' ? '施工廠商' : '顧問公司'}</td>
                                <td>${u.account}</td>
                                <td>${u.name}</td>
                                <td>
                                    <button class="btn btn-primary btn-sm approve-btn" data-id="${u.id}">核准</button>
                                    <button class="btn btn-outline btn-sm reject-btn" data-id="${u.id}">拒絕</button>
                                </td>
                            </tr>
                        `).join('')}
                        ${pendingUsers.length === 0 ? '<tr><td colspan="4" style="text-align:center;">無待審核申請</td></tr>' : ''}
                    </tbody>
                </table>
            </div>

            <h4 class="mt-6 mb-2">已註冊人員 (廠商/顧問)</h4>
            <div style="overflow-x: auto;" class="mb-6">
                <table>
                    <thead>
                        <tr>
                            <th>角色</th>
                            <th>帳號</th>
                            <th>姓名</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allUsers.filter(u => u.role !== 'resident').map(u => `
                            <tr>
                                <td>${u.role === 'contractor' ? '施工廠商' : (u.role === 'consultant' ? '顧問公司' : '管理員')}</td>
                                <td>${u.account}</td>
                                <td>${u.name}</td>
                                <td>
                                    ${u.role !== 'admin' ? `<button class="btn btn-outline btn-sm delete-user-btn" data-id="${u.id}">移除</button>` : ''}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <h4 class="mt-6 mb-2">住戶帳號管理</h4>
            <div style="overflow-x: auto;">
                <table>
                    <thead>
                        <tr>
                            <th>姓名</th>
                            <th>電話</th>
                            <th>地址</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${allResidents.map(r => `
                            <tr>
                                <td>${r.name}</td>
                                <td>${r.phone}</td>
                                <td class="text-sm">${r.address}</td>
                                <td>
                                    <button class="btn btn-outline btn-sm delete-resident-btn" data-id="${r.id}">移除</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = html;
    lucide.createIcons();

    // Event Handlers
    document.querySelectorAll('.approve-btn').forEach(btn => {
        btn.onclick = () => {
            window.store.approveUser(btn.dataset.id);
            window.renderAdminAccountsPage(container);
        };
    });

    document.querySelectorAll('.reject-btn, .delete-user-btn').forEach(btn => {
        btn.onclick = () => {
            if (confirm('確定要執行此操作嗎？')) {
                window.store.deleteUser(btn.dataset.id);
                window.renderAdminAccountsPage(container);
            }
        };
    });

    document.querySelectorAll('.delete-resident-btn').forEach(btn => {
        btn.onclick = () => {
            if (confirm('確定要移除此住戶紀錄嗎？')) {
                window.store.deleteResident(btn.dataset.id);
                window.renderAdminAccountsPage(container);
            }
        };
    });

    // Cloud Sync Handlers
    const syncStatus = document.getElementById('sync-status');
    
    document.getElementById('save-cloud-url-btn').onclick = async () => {
        const url = document.getElementById('cloud-url-input').value.trim();
        window.store.setCloudUrl(url);
        syncStatus.textContent = '正在同步至雲端...';
        syncStatus.className = 'text-sm text-primary';
        
        const res = await window.store.syncToCloud();
        if (res.success) {
            syncStatus.textContent = '同步成功！ (資料已更新至 Google 試算表)';
            syncStatus.className = 'text-sm text-success';
        } else {
            syncStatus.textContent = '同步失敗: ' + res.message;
            syncStatus.className = 'text-sm text-danger';
        }
    };

    document.getElementById('download-cloud-btn').onclick = async () => {
        if (!confirm('從雲端下載將會覆蓋您目前的本地資料，確定要繼續嗎？')) return;
        
        syncStatus.textContent = '正在從雲端抓取資料...';
        syncStatus.className = 'text-sm text-primary';
        
        const res = await window.store.syncFromCloud();
        if (res.success) {
            syncStatus.textContent = '下載成功！頁面將自動重新整理。';
            syncStatus.className = 'text-sm text-success';
            setTimeout(() => window.renderAdminAccountsPage(container), 1500);
        } else {
            syncStatus.textContent = '下載失敗: ' + res.message;
            syncStatus.className = 'text-sm text-danger';
        }
    };
};
