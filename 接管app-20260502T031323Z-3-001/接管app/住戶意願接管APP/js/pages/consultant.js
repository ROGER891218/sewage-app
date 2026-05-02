window.renderConsultantPage = function(container) {
    const blocks = window.store.getBlocks();
    const residents = window.store.getAllResidents();
    const naturalSort = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

    let html = `
        <div class="glass-card card mb-6">
            <div class="card-header" style="display:flex; justify-content:space-between; align-items:center;">
                <h3><i data-lucide="bar-chart-2"></i> 區域意願統計總覽</h3>
                <div style="display:flex; gap:8px; align-items:center;">
                    <select id="filter-project" class="form-control" style="width:auto; padding:5px 8px; font-size:0.8rem;"><option value="all">所有案名</option></select>
                    <select id="filter-block" class="form-control" style="width:auto; padding:5px 8px; font-size:0.8rem;"><option value="all">所有街廓</option></select>
                    <select id="filter-water" class="form-control" style="width:auto; padding:5px 8px; font-size:0.8rem;"><option value="all">所有水系</option></select>
                    <button class="btn btn-outline btn-sm" id="export-csv-btn"><i data-lucide="download"></i> 匯出報表</button>
                </div>
            </div>
            <div class="grid" style="grid-template-columns: 2fr 1fr; gap: 24px;">
                <div style="height: 350px; position: relative;"><canvas id="main-chart"></canvas></div>
                <div style="overflow-x: auto; border-left: 1px solid var(--card-border); padding-left: 20px;">
                    <table id="mini-stats-table"><thead><tr><th>項目</th><th>戶數</th></tr></thead><tbody id="mini-stats-body"></tbody></table>
                </div>
            </div>
        </div>
        <div class="glass-card card mt-4">
            <div class="card-header"><h3><i data-lucide="map"></i> 各街廓詳細數據</h3></div>
            <div style="overflow-x: auto;">
                <table>
                    <thead><tr><th>案名</th><th>街廓</th><th>水系</th><th>前巷</th><th>後巷</th><th>無意見</th><th>未表達</th><th>總戶數</th></tr></thead>
                    <tbody id="block-data-body"></tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = html;
    lucide.createIcons();
    let chartInstance = null;

    const updateUI = () => {
        const selP = document.getElementById('filter-project').value;
        const selB = document.getElementById('filter-block').value;
        const selW = document.getElementById('filter-water').value;
        let targetBlocks = blocks;
        if (selP !== 'all') targetBlocks = targetBlocks.filter(b => b.projectName === selP);
        if (selB !== 'all') targetBlocks = targetBlocks.filter(b => b.blockName === selB);
        if (selW !== 'all') targetBlocks = targetBlocks.filter(b => b.waterSystem === selW);
        
        const totals = targetBlocks.reduce((acc, b) => {
            const s = window.store.getBlockStats(b.id);
            acc.front += (s.front + s.side_front); acc.back += (s.back + s.side_back);
            acc.no_opinion += s.no_opinion; acc.unexpressed += s.unexpressed; acc.total += s.total;
            return acc;
        }, { front:0, back:0, no_opinion:0, unexpressed:0, total:0 });

        const chartCtx = document.getElementById('main-chart');
        if (chartCtx && window.Chart) {
            if (chartInstance) chartInstance.destroy();
            chartInstance = new Chart(chartCtx, {
                type: 'pie',
                data: {
                    labels: ['前巷', '後巷', '無意見', '未表達'],
                    datasets: [{ data: [totals.front, totals.back, totals.no_opinion, totals.unexpressed], backgroundColor: ['#2563eb', '#ef4444', '#d946ef', '#94a3b8'] }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            });
        }
        document.getElementById('mini-stats-body').innerHTML = `
            <tr><td>前巷</td><td class="font-bold" style="color:#2563eb">${totals.front}</td></tr>
            <tr><td>後巷</td><td class="font-bold" style="color:#ef4444">${totals.back}</td></tr>
            <tr><td>無意見</td><td class="font-bold" style="color:#d946ef">${totals.no_opinion}</td></tr>
            <tr><td>未表達</td><td class="font-bold" style="color:#94a3b8">${totals.unexpressed}</td></tr>
            <tr style="border-top:2px solid var(--card-border);"><td>總戶數</td><td class="font-bold">${totals.total}</td></tr>
        `;
        document.getElementById('block-data-body').innerHTML = targetBlocks.map(b => {
            const s = window.store.getBlockStats(b.id);
            return `<tr><td>${b.projectName}</td><td class="font-bold">${b.blockName}</td><td>${b.waterSystem}</td><td>${s.front+s.side_front}</td><td>${s.back+s.side_back}</td><td>${s.no_opinion}</td><td>${s.unexpressed}</td><td>${s.total}</td></tr>`;
        }).join('');
    };

    const populateFilters = () => {
        const pSelect = document.getElementById('filter-project');
        const bSelect = document.getElementById('filter-block');
        const wSelect = document.getElementById('filter-water');
        const projects = [...new Set(blocks.map(b => b.projectName))].filter(Boolean).sort(naturalSort);
        pSelect.innerHTML = '<option value="all">所有案名</option>' + projects.map(p => `<option value="${p}">${p}</option>`).join('');
        
        pSelect.onchange = () => {
            const p = pSelect.value;
            const filtered = p === 'all' ? blocks : blocks.filter(b => b.projectName === p);
            
            const bNames = [...new Set(filtered.map(b => b.blockName))].sort(naturalSort);
            bSelect.innerHTML = '<option value="all">所有街廓</option>' + bNames.map(b => `<option value="${b}">${b}</option>`).join('');
            
            const waters = [...new Set(filtered.map(blk => blk.waterSystem))].sort(naturalSort);
            wSelect.innerHTML = '<option value="all">所有水系</option>' + waters.map(w => `<option value="${w}">${w}</option>`).join('');
            
            updateUI();
        };

        bSelect.onchange = () => {
            const p = pSelect.value;
            const b = bSelect.value;
            const filtered = blocks.filter(blk => (p==='all'||blk.projectName===p) && (b==='all'||blk.blockName===b));
            const waters = [...new Set(filtered.map(blk => blk.waterSystem))].sort(naturalSort);
            wSelect.innerHTML = '<option value="all">所有水系</option>' + waters.map(w => `<option value="${w}">${w}</option>`).join('');
            updateUI();
        };
        wSelect.onchange = updateUI;
    };
    populateFilters(); updateUI();
};

window.renderConsultantAllocationPage = function(container) {
    const blocks = window.store.getBlocks();
    const residents = window.store.getAllResidents();
    const naturalSort = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });

    let activeTab = 'all'; // all, assigned, unassigned

    let html = `
        <div class="glass-card card">
            <div class="card-header" style="display:flex; justify-content:space-between; align-items:center;">
                <h3><i data-lucide="users"></i> 住戶街廓分配管理</h3>
                <div style="display:flex; gap:8px;">
                    <select id="res-filter-project" class="form-control" style="width:auto;"><option value="all">所有案名</option></select>
                    <select id="res-filter-block" class="form-control" style="width:auto;"><option value="all">所有街廓</option></select>
                    <select id="res-filter-water" class="form-control" style="width:auto;"><option value="all">所有水系</option></select>
                    <button class="btn btn-outline btn-sm" id="import-addr-btn"><i data-lucide="file-up"></i> 匯入本區地址清單</button>
                    <button class="btn btn-outline btn-sm" id="batch-delete-btn" style="color:var(--danger); border-color:var(--danger); display:none;"><i data-lucide="trash-2"></i> 批次刪除</button>
                    <button class="btn btn-primary btn-sm" id="batch-save-btn">一鍵儲存全部</button>
                </div>
            </div>
            
            <div class="tabs-container" style="padding:0 15px; margin-top:10px; display:flex; gap:20px; border-bottom:1px solid var(--card-border);">
                <div class="tab-item active" data-tab="all" style="padding:10px 5px; cursor:pointer; font-weight:bold; border-bottom:3px solid var(--primary);">全部</div>
                <div class="tab-item" data-tab="assigned" style="padding:10px 5px; cursor:pointer; color:var(--text-muted);">已分配</div>
                <div class="tab-item" data-tab="unassigned" style="padding:10px 5px; cursor:pointer; color:var(--text-muted);">未分配</div>
            </div>

            <div style="padding:15px;">
                <div id="allocation-table-container" style="overflow-x:auto; border:1px solid var(--card-border); border-radius:8px;"></div>
            </div>
        </div>

        <!-- Address Import Modal -->
        <div id="addr-modal" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); z-index:1000; align-items:center; justify-content:center;">
            <div class="glass-card card" style="width:90%; max-width:500px; padding:20px;">
                <h3 id="addr-modal-title">街廓地址批次匯入</h3>
                <p class="text-muted mb-4">請在下方輸入地址 (每行一個地址，可從 Excel 直接貼上)</p>
                <textarea id="addr-input" class="form-control" style="height:200px; margin-bottom:15px; font-size:0.9rem;" placeholder="台中市南屯區..."></textarea>
                <div style="display:flex; gap:10px;">
                    <button class="btn btn-primary" id="save-addr-btn" style="flex:1;">儲存並匯入</button>
                    <button class="btn btn-outline" id="close-addr-btn" style="flex:1;">關閉</button>
                </div>
            </div>
        </div>
    `;
    container.innerHTML = html;
    lucide.createIcons();

    const renderTable = (addressList, residentList, selP, selBName, selW) => {
        if (addressList.length === 0 && residentList.length === 0) return '<div class="p-8 text-center text-muted">目前無資料，請先匯入地址清單或等待住戶登錄</div>';
        
        // Merge Logic
        let allRows = [];
        addressList.forEach(addr => {
            const matchedRes = residentList.find(r => r.address === addr.address);
            allRows.push({ address: addr.address, resident: matchedRes, isPredefined: true, blockId: addr.blockId, addrId: addr.id });
        });
        residentList.forEach(res => {
            if (!addressList.some(addr => addr.address === res.address)) {
                allRows.push({ address: res.address, resident: res, isPredefined: false, blockId: res.blockId });
            }
        });

        // Filter by Tab
        let rows = allRows;
        if (activeTab === 'assigned') {
            rows = allRows.filter(r => r.resident && r.resident.status === 'processed');
        } else if (activeTab === 'unassigned') {
            rows = allRows.filter(r => !r.resident || r.resident.status !== 'processed');
        }

        if (rows.length === 0) return '<div class="p-8 text-center text-muted">此分類目前無資料</div>';

        return `
            <table class="text-sm">
                <thead>
                    <tr>
                        <th style="width:40px;"><input type="checkbox" id="select-all-alloc"></th>
                        <th style="min-width:180px;">地址</th>
                        <th style="min-width:120px;">姓名</th>
                        <th style="min-width:120px;">電話</th>
                        <th style="min-width:80px;">意願</th>
                        <th style="min-width:80px;">排水</th>
                        <th style="min-width:100px;">身分</th>
                        <th style="min-width:100px;">核定街廓</th>
                        <th style="min-width:100px;">核定水系</th>
                        <th>操作</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(row => {
                        const d = row.resident || { id: 'TMP_'+row.address, name: '', phone: '', willingness: 'none', drainage: 'unfilled', identity: 'owner', status: 'pending' };
                        const isRegistered = !!row.resident;
                        
                        const rowBlocks = blocks.filter(b => (selP==='all'||b.projectName===selP));
                        const targetBlock = blocks.find(b => b.id === (d.blockId || row.blockId));
                        
                        let targetBlockName = targetBlock ? targetBlock.blockName : selBName;
                        if (targetBlockName === 'all') targetBlockName = '';
                        
                        let targetBlockId = d.blockId || row.blockId;
                        if (!targetBlockId && selBName !== 'all' && selW !== 'all') {
                            const b = blocks.find(x => x.projectName === selP && x.blockName === selBName && x.waterSystem === selW);
                            if (b) targetBlockId = b.id;
                        }

                        return `
                            <tr class="res-row ${isRegistered ? '' : 'text-muted'}" data-id="${d.id}" data-address="${row.address}" data-addrid="${row.addrId || ''}">
                                <td><input type="checkbox" class="row-checkbox" data-id="${d.id}" data-addrid="${row.addrId || ''}"></td>
                                <td>
                                    <input type="text" class="edit-address form-control" value="${row.address}" style="width:100%; padding:4px 8px; font-size:0.8rem;">
                                    ${!row.isPredefined ? '<span class="badge badge-outline" style="font-size:0.6rem; margin-top:4px; display:inline-block;">手動輸入</span>' : ''}
                                </td>
                                <td><input type="text" class="edit-name form-control" value="${d.name || ''}" placeholder="未登錄" style="width:100%; padding:4px 8px; font-size:0.8rem;"></td>
                                <td><input type="text" class="edit-phone form-control" value="${d.phone || ''}" placeholder="未填" style="width:100%; padding:4px 8px; font-size:0.8rem;"></td>
                                <td>
                                    <select class="edit-willingness" data-id="${d.id}" style="width:100%; border:${isRegistered?'':'1px dashed #ccc'}">
                                        <option value="none" ${!d.willingness || d.willingness==='none'?'selected':''}>未表達</option>
                                        <option value="no_opinion" ${d.willingness==='no_opinion'?'selected':''}>無意見/依多數</option>
                                        <option value="front" ${d.willingness==='front'?'selected':''}>前巷</option>
                                        <option value="back" ${d.willingness==='back'?'selected':''}>後巷</option>
                                        <option value="side_front" ${d.willingness==='side_front'?'selected':''}>側前</option>
                                        <option value="side_back" ${d.willingness==='side_back'?'selected':''}>側後</option>
                                    </select>
                                </td>
                                <td>
                                    <select class="edit-drainage" data-id="${d.id}" style="width:100%;">
                                        <option value="unfilled" ${!d.drainage||d.drainage==='unfilled'?'selected':''}>未填</option>
                                        <option value="front" ${d.drainage==='front'?'selected':''}>前巷</option>
                                        <option value="back" ${d.drainage==='back'?'selected':''}>後巷</option>
                                        <option value="side" ${d.drainage==='side'?'selected':''}>側邊</option>
                                    </select>
                                </td>
                                <td>
                                    <select class="edit-identity" data-id="${d.id}" style="width:100%;">
                                        <option value="owner" ${d.identity==='owner'?'selected':''}>所有權人</option>
                                        <option value="agent" ${d.identity==='agent'?'selected':''}>代理人</option>
                                        <option value="tenant" ${d.identity==='tenant'?'selected':''}>承租人</option>
                                    </select>
                                </td>
                                <td>
                                    <select class="edit-alloc-block-name" data-id="${d.id}" style="width:100%;">
                                        <option value="">-- 街廓 --</option>
                                        ${[...new Set(rowBlocks.map(b => b.blockName))].sort(naturalSort).map(bn => `<option value="${bn}" ${targetBlockName===bn?'selected':''}>${bn}</option>`).join('')}
                                    </select>
                                </td>
                                <td>
                                    <select class="edit-alloc-water-system" data-id="${d.id}" style="width:100%;">
                                        <option value="">-- 水系 --</option>
                                        ${rowBlocks.filter(b => b.blockName === targetBlockName).map(blk => `<option value="${blk.id}" ${targetBlockId===blk.id?'selected':''}>${blk.waterSystem}</option>`).join('')}
                                    </select>
                                </td>
                                <td>
                                    <div style="display:flex; gap:4px;">
                                        <button class="btn ${d.status==='processed'?'btn-outline':'btn-primary'} btn-sm save-action" data-id="${d.id}" style="white-space:nowrap;">
                                            ${d.status==='processed'?'更新':'核定'}
                                        </button>
                                        <button class="btn btn-outline btn-sm delete-action" data-id="${d.id}" data-addrid="${row.addrId || ''}" style="color:var(--danger); border-color:var(--danger); padding:2px 6px;"><i data-lucide="trash-2" style="width:14px;"></i></button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    };

    const updateAllocationUI = () => {
        const selP = document.getElementById('res-filter-project').value;
        const selBName = document.getElementById('res-filter-block').value;
        const selW = document.getElementById('res-filter-water').value;
        
        // 1. Get filtered addresses
        let filteredAddrs = [];
        let targetBlocksForAddr = blocks.filter(b => 
            (selP === 'all' || b.projectName === selP) && 
            (selBName === 'all' || b.blockName === selBName) &&
            (selW === 'all' || b.waterSystem === selW)
        );
        
        targetBlocksForAddr.forEach(blk => {
            filteredAddrs = [...filteredAddrs, ...window.store.getAddressesByBlock(blk.id)];
        });

        // 2. Get filtered residents
        const filteredRes = residents.filter(r => 
            (selP==='all'||r.projectName===selP) && 
            (selBName==='all'||r.blockName===selBName) &&
            (selW==='all'||r.waterSystem===selW)
        );
        
        document.getElementById('allocation-table-container').innerHTML = renderTable(filteredAddrs, filteredRes, selP, selBName, selW);
        lucide.createIcons();

        // Row Select Cascading logic
        document.querySelectorAll('.edit-alloc-block-name').forEach(sel => {
            sel.onchange = () => {
                const blockName = sel.value;
                const row = sel.closest('tr');
                const waterSel = row.querySelector('.edit-alloc-water-system');
                const selP = document.getElementById('res-filter-project').value;
                
                const filtered = blocks.filter(b => (selP==='all'||b.projectName===selP) && b.blockName === blockName);
                waterSel.innerHTML = '<option value="">-- 水系 --</option>' + 
                    filtered.map(blk => `<option value="${blk.id}">${blk.waterSystem}</option>`).join('');
            };
        });
        
        // Tab Listeners
        document.querySelectorAll('.tab-item').forEach(tab => {
            tab.onclick = () => {
                activeTab = tab.dataset.tab;
                document.querySelectorAll('.tab-item').forEach(t => {
                    t.classList.remove('active');
                    t.style.fontWeight = 'normal';
                    t.style.color = 'var(--text-muted)';
                    t.style.borderBottom = 'none';
                });
                tab.classList.add('active');
                tab.style.fontWeight = 'bold';
                tab.style.color = 'var(--text-main)';
                tab.style.borderBottom = '3px solid var(--primary)';
                updateAllocationUI();
            };
        });

        // Checkbox Logic
        const selectAll = document.getElementById('select-all-alloc');
        const rowChecks = document.querySelectorAll('.row-checkbox');
        const batchDelBtn = document.getElementById('batch-delete-btn');

        if (selectAll) {
            selectAll.onclick = () => {
                rowChecks.forEach(c => c.checked = selectAll.checked);
                batchDelBtn.style.display = Array.from(rowChecks).some(c => c.checked) ? 'flex' : 'none';
            };
        }

        rowChecks.forEach(c => {
            c.onchange = () => {
                batchDelBtn.style.display = Array.from(rowChecks).some(c => c.checked) ? 'flex' : 'none';
                if (selectAll) selectAll.checked = Array.from(rowChecks).every(c => c.checked);
            };
        });

        if (batchDelBtn) {
            batchDelBtn.onclick = () => {
                const selected = Array.from(rowChecks).filter(c => c.checked);
                if (selected.length === 0) return;
                if (confirm(`確定要刪除這 ${selected.length} 筆資料嗎？(包含已註冊住戶與匯入地址)`)) {
                    selected.forEach(c => {
                        const rid = c.dataset.id;
                        const aid = c.dataset.addrid;
                        if (rid && !rid.startsWith('TMP_')) window.store.deleteResident(rid);
                        if (aid) window.store.deleteAddress(aid);
                    });
                    alert('批次刪除完成');
                    window.renderConsultantAllocationPage(container);
                }
            };
        }

        // Save Listeners
        document.querySelectorAll('.save-action').forEach(btn => {
            btn.onclick = () => {
                const id = btn.dataset.id;
                const row = btn.closest('tr');
                const isUpdating = btn.innerText === '更新';
                const isRegistered = !id.startsWith('TMP_');
                
                if (isUpdating && !confirm('確定要更新資料嗎？')) return;

                const data = {
                    address: row.querySelector('.edit-address').value,
                    name: row.querySelector('.edit-name').value.trim(),
                    phone: row.querySelector('.edit-phone').value.trim(),
                    willingness: row.querySelector('.edit-willingness').value,
                    drainage: row.querySelector('.edit-drainage').value,
                    identity: row.querySelector('.edit-identity').value,
                    blockId: row.querySelector('.edit-alloc-water-system').value,
                    status: 'processed'
                };
                
                if (!data.name || !data.phone) return alert('住戶未填寫完整資料（姓名或電話），無法進行核定！');
                if (!data.blockId) return alert('請選擇核定街廓與水系');

                if (isRegistered) {
                    window.store.updateResident(id, data);
                } else {
                    const block = blocks.find(b => b.id === data.blockId);
                    window.store.findOrCreateResident(data.name || '系統手動填寫', data.phone || 'N/A', data.address, 'N/A', {
                        projectName: block.projectName,
                        blockName: block.blockName,
                        waterSystem: block.waterSystem,
                        ...data
                    });
                }
                alert('儲存成功');
                window.renderConsultantAllocationPage(container);
            };
        });

        document.querySelectorAll('.delete-action').forEach(btn => {
            btn.onclick = () => {
                const rid = btn.dataset.id;
                const aid = btn.dataset.addrid;
                if (confirm('確定要永久刪除此筆資料嗎？')) {
                    if (rid && !rid.startsWith('TMP_')) window.store.deleteResident(rid);
                    if (aid) window.store.deleteAddress(aid);
                    window.renderConsultantAllocationPage(container);
                }
            };
        });
    };

    const pSel = document.getElementById('res-filter-project');
    const bSel = document.getElementById('res-filter-block');
    const wSel = document.getElementById('res-filter-water');
    
    const projects = [...new Set(blocks.map(b => b.projectName))].filter(Boolean).sort(naturalSort);
    pSel.innerHTML = '<option value="all">所有案名</option>' + projects.map(p => `<option value="${p}">${p}</option>`).join('');
    
    pSel.onchange = () => {
        const p = pSel.value;
        const filtered = p === 'all' ? blocks : blocks.filter(b => b.projectName === p);
        
        const bNames = [...new Set(filtered.map(b => b.blockName))].sort(naturalSort);
        bSel.innerHTML = '<option value="all">所有街廓</option>' + bNames.map(b => `<option value="${b}">${b}</option>`).join('');
        
        const waters = [...new Set(filtered.map(blk => blk.waterSystem))].sort(naturalSort);
        wSel.innerHTML = '<option value="all">所有水系</option>' + waters.map(w => `<option value="${w}">${w}</option>`).join('');
        
        updateAllocationUI();
    };
    
    bSel.onchange = () => {
        const p = pSel.value;
        const b = bSel.value;
        const filtered = blocks.filter(blk => (p==='all'||blk.projectName===p) && (b==='all'||blk.blockName===b));
        const waters = [...new Set(filtered.map(blk => blk.waterSystem))].sort(naturalSort);
        wSel.innerHTML = '<option value="all">所有水系</option>' + waters.map(w => `<option value="${w}">${w}</option>`).join('');
        updateAllocationUI();
    };
    
    wSel.onchange = updateAllocationUI;

    updateAllocationUI();

    // Modal Logic
    document.getElementById('import-addr-btn').onclick = () => {
        const selP = pSel.value;
        const selB = bSel.value;
        if (selP === 'all' || selB === 'all') return alert('請先選擇案名與街廓再進行地址匯入');
        
        document.getElementById('addr-modal-title').innerText = `${selB} - 地址批次匯入`;
        document.getElementById('addr-input').value = '';
        document.getElementById('addr-modal').style.display = 'flex';
    };

    document.getElementById('close-addr-btn').onclick = () => {
        document.getElementById('addr-modal').style.display = 'none';
    };

    document.getElementById('save-addr-btn').onclick = () => {
        const selP = pSel.value;
        const selB = bSel.value;
        const selW = wSel.value;
        const block = blocks.find(b => b.projectName === selP && b.blockName === selB && (selW==='all' || b.waterSystem === selW));
        if (!block) return alert('找不到對應的街廓與水系，請確認篩選條件。');
        
        const addrs = document.getElementById('addr-input').value.split('\n').map(s => s.trim()).filter(Boolean);
        window.store.importAddresses(block.id, addrs);
        alert('地址匯入成功！');
        document.getElementById('addr-modal').style.display = 'none';
        updateAllocationUI();
    };

    document.getElementById('batch-save-btn').onclick = () => {
        const rows = document.querySelectorAll('.res-row');
        let count = 0;
        rows.forEach(row => {
            const id = row.dataset.id;
            const bId = row.querySelector('.edit-alloc-water-system').value;
            if (bId) {
                const data = {
                    address: row.querySelector('.edit-address').value,
                    name: row.querySelector('.edit-name').value.trim(),
                    phone: row.querySelector('.edit-phone').value.trim(),
                    willingness: row.querySelector('.edit-willingness').value,
                    drainage: row.querySelector('.edit-drainage').value,
                    identity: row.querySelector('.edit-identity').value,
                    blockId: bId,
                    status: 'processed'
                };
                if (!data.name || !data.phone) return; // Batch skip incomplete
                if (id.startsWith('TMP_')) {
                    const block = blocks.find(b => b.id === bId);
                    window.store.findOrCreateResident(data.name || '系統手動填寫', data.phone || 'N/A', data.address, 'N/A', {
                        projectName: block.projectName,
                        blockName: block.blockName,
                        waterSystem: block.waterSystem,
                        ...data
                    });
                } else {
                    window.store.updateResident(id, data);
                }
                count++;
            }
        });
        if (count > 0) { alert(`已更新 ${count} 筆資料`); window.renderConsultantAllocationPage(container); }
    };
};
