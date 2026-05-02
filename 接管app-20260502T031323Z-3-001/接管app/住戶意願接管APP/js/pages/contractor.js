window.renderContractorPage = function(container, initialFilters = null) {
    const residents = window.store.getAllResidents();
    
    let html = `
        <div class="glass-card card mb-4">
            <div class="card-header">
                <h3><i data-lucide="droplet"></i> 現場試水回報</h3>
                <p class="text-muted" style="font-size:0.9rem;">輸入實際試水結果，系統將自動比對住戶意願</p>
            </div>
            <form id="water-test-form">
                <div class="grid" style="grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                    <div class="form-group mb-0">
                        <label>案名</label>
                        <select id="form-project" class="form-control" style="font-size:0.85rem; padding:4px 8px;">
                            <option value="all">所有案名</option>
                        </select>
                    </div>
                    <div class="form-group mb-0">
                        <label>街廓</label>
                        <select id="form-block" class="form-control" style="font-size:0.85rem; padding:4px 8px;">
                            <option value="all">所有街廓</option>
                        </select>
                    </div>
                    <div class="form-group mb-0">
                        <label>水系</label>
                        <select id="form-water" class="form-control" style="font-size:0.85rem; padding:4px 8px;">
                            <option value="all">所有水系</option>
                        </select>
                    </div>
                </div>
                <div class="grid" style="grid-template-columns: 2fr 1fr; gap: 15px; margin-bottom: 15px;">
                    <div class="form-group mb-0">
                        <label>選擇住戶 (留空則套用至上方篩選的所有住戶)</label>
                        <select id="resident-select">
                            <option value="">-- 批次套用至全區 --</option>
                        </select>
                    </div>
                    <div class="form-group mb-0">
                        <label>試水建議方向</label>
                        <select id="result-select" required>
                            <option value="">請選擇...</option>
                            <option value="front">前巷</option>
                            <option value="back">後巷</option>
                            <option value="side_front">側(前)</option>
                            <option value="side_back">側(後)</option>
                            <option value="none">無意見</option>
                        </select>
                    </div>
                </div>
                <button type="submit" class="btn btn-primary">送出試水結果</button>
            </form>
        </div>

        <div class="glass-card card mb-4">
            <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <div>
                    <h3><i data-lucide="users"></i> 住戶街廓分配管理</h3>
                    <p class="text-muted" style="font-size:0.8rem;">協助確認住戶登入時填寫的資訊並分配正確街廓</p>
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                    <select id="alloc-project" class="form-control" style="width:auto; padding:4px 8px; font-size:0.8rem;">
                        <option value="all">案名篩選</option>
                    </select>
                    <select id="alloc-block" class="form-control" style="width:auto; padding:4px 8px; font-size:0.8rem;">
                        <option value="all">街廓篩選</option>
                    </select>
                    <select id="alloc-water" class="form-control" style="width:auto; padding:4px 8px; font-size:0.8rem;">
                        <option value="all">水系篩選</option>
                    </select>
                </div>
            </div>
            <div id="allocation-table-container" style="overflow-x: auto; max-height: 400px;">
                <!-- Injected by updateAllocationTable -->
            </div>
        </div>

        <div class="glass-card card">
            <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                <h3><i data-lucide="list"></i> 試水紀錄清單</h3>
                <div class="tabs" style="display:flex; gap:15px;" id="test-list-tabs">
                    <span class="tab-item active" data-tab="untested" style="cursor:pointer; font-weight:600; color:var(--primary); border-bottom:3px solid var(--primary); padding-bottom:5px;">未試水</span>
                    <span class="tab-item" data-tab="tested" style="cursor:pointer; font-weight:600; color:var(--text-light); padding-bottom:5px;">已試水</span>
                </div>
            </div>
            <div id="water-test-list-container" style="overflow-x: auto;">
                <!-- Injected by updateWaterTestList -->
            </div>
        </div>
    `;
    container.innerHTML = html;
    lucide.createIcons();

    if (initialFilters) {
        Object.keys(initialFilters).forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = initialFilters[id];
        });
    }

    const blocks = window.store.getBlocks();
    const allResidents = window.store.getAllResidents();

    const naturalSort = (a, b) => {
        const re = /(\d+)/g;
        const aParts = String(a).split(re);
        const bParts = String(b).split(re);
        const len = Math.min(aParts.length, bParts.length);
        for (let i = 0; i < len; i++) {
            if (aParts[i] !== bParts[i]) {
                const aNum = parseInt(aParts[i], 10);
                const bNum = parseInt(bParts[i], 10);
                if (!isNaN(aNum) && !isNaN(bNum)) return aNum - bNum;
                return aParts[i].localeCompare(bParts[i]);
            }
        }
        return aParts.length - bParts.length;
    };

    const populateCascading = (prefix) => {
        const pSelect = document.getElementById(`${prefix}-project`);
        const bSelect = document.getElementById(`${prefix}-block`);
        const wSelect = document.getElementById(`${prefix}-water`);
        
        const curP = pSelect.value;
        const curB = bSelect.value;
        const curW = wSelect.value;
        
        // Projects
        const projects = [...new Set(blocks.map(b => b.projectName))].filter(Boolean).sort(naturalSort);
        pSelect.innerHTML = `<option value="all">${prefix==='form'?'所有案名':'案名篩選'}</option>` + 
            projects.map(p => `<option value="${p}" ${p===curP?'selected':''}>${p}</option>`).join('');

        // Blocks
        const filteredForB = curP === 'all' ? blocks : blocks.filter(b => b.projectName === curP);
        const blockNames = [...new Set(filteredForB.map(b => b.blockName))].filter(Boolean).sort(naturalSort);
        bSelect.innerHTML = `<option value="all">${prefix==='form'?'所有街廓':'街廓篩選'}</option>` + 
            blockNames.map(b => `<option value="${b}" ${b===curB?'selected':''}>${b}</option>`).join('');

        // Waters
        let filteredForW = filteredForB;
        if (curB !== 'all') filteredForW = filteredForW.filter(b => b.blockName === curB);
        const waters = [...new Set(filteredForW.map(b => b.waterSystem))].filter(Boolean).sort(naturalSort);
        wSelect.innerHTML = `<option value="all">${prefix==='form'?'所有水系':'水系篩選'}</option>` + 
            waters.map(w => `<option value="${w}" ${w===curW?'selected':''}>${w}</option>`).join('');
    };

    const updateResidentDropdown = () => {
        const p = document.getElementById('form-project').value;
        const bName = document.getElementById('form-block').value;
        const w = document.getElementById('form-water').value;
        const select = document.getElementById('resident-select');

        const filteredResidents = allResidents.filter(r => {
            const block = blocks.find(bl => bl.id === r.blockId);
            const matchP = (p === 'all' || (block ? block.projectName === p : r.projectName === p));
            const matchB = (bName === 'all' || (block ? block.blockName === bName : r.blockName === bName));
            const matchW = (w === 'all' || (block ? block.waterSystem === w : r.waterSystem === w));
            return matchP && matchB && matchW;
        });
        const targetBlocks = blocks.filter(b => 
            (p === 'all' || b.projectName === p) &&
            (bName === 'all' || b.blockName === bName) &&
            (w === 'all' || b.waterSystem === w)
        );

        let filteredAddresses = [];
        targetBlocks.forEach(blk => {
            filteredAddresses = [...filteredAddresses, ...window.store.getAddressesByBlock(blk.id)];
        });

        // Exclude addresses that already have a registered resident
        const predefinedOnly = filteredAddresses.filter(a => !allResidents.some(r => r.address === a.address));

        const options = [];
        filteredResidents.forEach(r => {
            options.push(`<option value="RES_${r.id}">${r.name || '未登錄'} - ${r.address} (意願: ${window.store.translateWillingness(r.willingness)})</option>`);
        });
        predefinedOnly.forEach(a => {
            options.push(`<option value="ADDR_${a.id}_${a.blockId}">${a.address} (尚未登錄意願)</option>`);
        });

        select.innerHTML = '<option value="">請選擇住戶...</option>' + options.join('');
    };

    const updateAllocationTable = () => {
        const p = document.getElementById('alloc-project').value;
        const bName = document.getElementById('alloc-block').value;
        const w = document.getElementById('alloc-water').value;
        const containerTable = document.getElementById('allocation-table-container');

        const filteredResidents = allResidents.filter(r => {
            const block = blocks.find(bl => bl.id === r.blockId);
            const matchP = (p === 'all' || (block ? block.projectName === p : r.projectName === p));
            const matchB = (bName === 'all' || (block ? block.blockName === bName : r.blockName === bName));
            const matchW = (w === 'all' || (block ? block.waterSystem === w : r.waterSystem === w));
            return matchP && matchB && matchW;
        });

        containerTable.innerHTML = `
            <table>
                <thead>
                    <tr><th>姓名/電話</th><th>登記地址</th><th>分配街廓</th><th>操作</th></tr>
                </thead>
                <tbody>
                    ${filteredResidents.map(r => `
                        <tr>
                            <td>
                                <strong>${r.name || '未填寫'}</strong><br>
                                <small>${r.phone}</small><br>
                                <small style="color:var(--primary);">[${r.projectName || '無案名'}]</small>
                            </td>
                            <td><input type="text" value="${r.address}" class="res-addr" data-id="${r.id}" style="width:100%;"></td>
                            <td>
                                <select class="res-block" data-id="${r.id}">
                                    <option value="">未分配</option>
                                    ${blocks.map(b => `<option value="${b.id}" ${r.blockId === b.id ? 'selected' : ''}>${b.code} (${b.blockName})</option>`).join('')}
                                </select>
                            </td>
                            <td><button class="btn btn-outline btn-sm save-res" data-id="${r.id}">儲存</button></td>
                        </tr>
                    `).join('')}
                    ${filteredResidents.length === 0 ? '<tr><td colspan="4" style="text-align:center;">無相符住戶</td></tr>' : ''}
                </tbody>
            </table>
        `;

        containerTable.querySelectorAll('.save-res').forEach(btn => {
            btn.onclick = () => {
                const id = btn.dataset.id;
                const address = containerTable.querySelector(`.res-addr[data-id="${id}"]`).value;
                const blockId = containerTable.querySelector(`.res-block[data-id="${id}"]`).value;
                window.store.updateResident(id, { address, blockId });
                alert('已儲存');
                
                const curFilters = {
                    'form-project': document.getElementById('form-project').value,
                    'form-block': document.getElementById('form-block').value,
                    'form-water': document.getElementById('form-water').value,
                    'alloc-project': document.getElementById('alloc-project').value,
                    'alloc-block': document.getElementById('alloc-block').value,
                    'alloc-water': document.getElementById('alloc-water').value
                };
                window.renderContractorPage(container, curFilters);
            };
        });
    };

    const updateWaterTestList = () => {
        const p = document.getElementById('form-project').value;
        const bName = document.getElementById('form-block').value;
        const w = document.getElementById('form-water').value;
        const activeTab = document.querySelector('#test-list-tabs .active').dataset.tab;
        
        const targetBlocks = blocks.filter(b => 
            (p === 'all' || b.projectName === p) &&
            (bName === 'all' || b.blockName === bName) &&
            (w === 'all' || b.waterSystem === w)
        );

        let filteredAddresses = [];
        targetBlocks.forEach(blk => {
            filteredAddresses = [...filteredAddresses, ...window.store.getAddressesByBlock(blk.id)];
        });

        const filteredResidents = allResidents.filter(r => {
            const block = blocks.find(bl => bl.id === r.blockId);
            const matchP = (p === 'all' || (block ? block.projectName === p : r.projectName === p));
            const matchB = (bName === 'all' || (block ? block.blockName === bName : r.blockName === bName));
            const matchW = (w === 'all' || (block ? block.waterSystem === w : r.waterSystem === w));
            return matchP && matchB && matchW;
        });

        const predefinedOnly = filteredAddresses.filter(a => !filteredResidents.some(r => r.address === a.address));

        const allItems = [
            ...filteredResidents.map(r => ({ ...r, type: 'RES', block: blocks.find(b => b.id === r.blockId) })),
            ...predefinedOnly.map(a => ({ ...a, type: 'ADDR', block: blocks.find(b => b.id === a.blockId) }))
        ];

        const tests = window.store.getData().waterTests;
        
        const rows = allItems.filter(item => {
            const hasTest = item.type === 'RES' && tests.some(t => t.residentId === item.id);
            if (activeTab === 'tested') return hasTest;
            if (activeTab === 'untested') return !hasTest;
            return true;
        }).map(item => {
            const hasTest = item.type === 'RES' && tests.some(t => t.residentId === item.id);
            const latestTest = hasTest ? tests.filter(t => t.residentId === item.id).pop() : null;
            const b = item.block;
            const pName = b ? b.projectName : (item.projectName || '-');
            const bName = b ? b.blockName : (item.blockName || '-');
            const wName = b ? b.waterSystem : (item.waterSystem || '-');
            
            const oldWillingness = item.willingness || 'none';
            const testResult = latestTest ? latestTest.result : 'none';
            const match = hasTest && ((oldWillingness === testResult) || (oldWillingness === 'none'));

            return `
                <tr>
                    <td>${latestTest ? new Date(latestTest.date).toLocaleString() : '-'}</td>
                    <td>${pName}</td>
                    <td>${bName}</td>
                    <td>${wName}</td>
                    <td style="max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.address}</td>
                    <td>${item.type === 'RES' ? window.store.translateWillingness(oldWillingness) : '尚未登錄'}</td>
                    <td>${hasTest ? window.store.translateWillingness(testResult) : '-'}</td>
                    <td>
                        ${hasTest ? `
                            <span style="color: ${match ? 'var(--success)' : 'var(--danger)'}">
                                ${match ? '<i data-lucide="check-circle" style="width:12px;"></i> 一致' : '<i data-lucide="alert-triangle" style="width:12px;"></i> 衝突'}
                            </span>
                        ` : '-'}
                    </td>
                </tr>
            `;
        });

        document.getElementById('water-test-list-container').innerHTML = `
            <table class="text-xs">
                <thead>
                    <tr>
                        <th>最新測試時間</th>
                        <th>案名</th>
                        <th>街廓</th>
                        <th>水系</th>
                        <th>住戶地址</th>
                        <th>原意願</th>
                        <th>試水建議</th>
                        <th>狀態比對</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.length > 0 ? rows.join('') : '<tr><td colspan="8" style="text-align:center; padding:20px;">無符合條件之資料</td></tr>'}
                </tbody>
            </table>
        `;
        lucide.createIcons();
    };

    populateCascading('form');
    populateCascading('alloc');
    updateResidentDropdown();
    updateAllocationTable();
    updateWaterTestList();

    // Tab Listeners
    document.querySelectorAll('#test-list-tabs .tab-item').forEach(tab => {
        tab.onclick = () => {
            document.querySelectorAll('#test-list-tabs .tab-item').forEach(t => {
                t.classList.remove('active');
                t.style.color = 'var(--text-light)';
                t.style.borderBottom = 'none';
                t.style.fontWeight = 'normal';
            });
            tab.classList.add('active');
            tab.style.color = 'var(--primary)';
            tab.style.borderBottom = '3px solid var(--primary)';
            tab.style.fontWeight = '600';
            updateWaterTestList();
        };
    });

    ['form-project', 'form-block', 'form-water'].forEach(id => {
        document.getElementById(id).onchange = () => {
            if (id.includes('project')) document.getElementById(id.replace('project','block')).value = 'all';
            populateCascading('form');
            updateResidentDropdown();
            updateWaterTestList();
        };
    });

    ['alloc-project', 'alloc-block', 'alloc-water'].forEach(id => {
        document.getElementById(id).onchange = () => {
            if (id.includes('project')) document.getElementById(id.replace('project','block')).value = 'all';
            populateCascading('alloc');
            updateAllocationTable();
        };
    });

    document.getElementById('water-test-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const p = document.getElementById('form-project').value;
        const bName = document.getElementById('form-block').value;
        const w = document.getElementById('form-water').value;
        const selectedVal = document.getElementById('resident-select').value;
        const resResult = document.getElementById('result-select').value;

        if (!resResult) return alert('請選擇試水建議方向');

        const curFilters = {
            'form-project': p,
            'form-block': bName,
            'form-water': w,
            'alloc-project': document.getElementById('alloc-project').value,
            'alloc-block': document.getElementById('alloc-block').value,
            'alloc-water': document.getElementById('alloc-water').value
        };

        if (selectedVal) {
            // Single resident submission
            let finalRid = '';
            if (selectedVal.startsWith('RES_')) {
                finalRid = selectedVal.replace('RES_', '');
            } else if (selectedVal.startsWith('ADDR_')) {
                const parts = selectedVal.split('_');
                const aid = parts[1];
                const bId = parts[2];
                const addrObj = window.store.getData().addresses.find(x => x.id === aid);
                const blockObj = blocks.find(b => b.id === bId);
                if (addrObj && blockObj) {
                    const newRes = window.store.findOrCreateResident('未登錄', '未填', addrObj.address, 'none', { 
                        projectName: blockObj.projectName,
                        blockName: blockObj.blockName,
                        waterSystem: blockObj.waterSystem
                    });
                    finalRid = newRes.id;
                }
            }
            
            if (!finalRid) return alert('無法處理該住戶資料');

            // Overwrite Check
            const tests = window.store.getData().waterTests;
            const existingTests = tests.filter(t => t.residentId === finalRid);
            if (existingTests.length > 0) {
                const lastTest = existingTests[existingTests.length - 1];
                if (lastTest.result !== resResult) {
                    const oldStr = window.store.translateWillingness(lastTest.result);
                    const newStr = window.store.translateWillingness(resResult);
                    if (!confirm(`此住戶原試水為「${oldStr}」，確定要覆蓋為「${newStr}」嗎？`)) return;
                }
            }

            window.store.submitWaterTest(finalRid, resResult);
            alert('試水結果已送出');
            window.renderContractorPage(container, curFilters);
        } else {
            // Batch submission
            if (p === 'all' && bName === 'all' && w === 'all') {
                return alert('請至少選擇一個案名、街廓或水系來進行批次填報');
            }

            const targetBlocks = blocks.filter(b => 
                (p === 'all' || b.projectName === p) &&
                (bName === 'all' || b.blockName === bName) &&
                (w === 'all' || b.waterSystem === w)
            );

            // Get registered residents
            const filteredResidents = allResidents.filter(r => {
                const block = blocks.find(bl => bl.id === r.blockId);
                const matchP = (p === 'all' || (block ? block.projectName === p : r.projectName === p));
                const matchB = (bName === 'all' || (block ? block.blockName === bName : r.blockName === bName));
                const matchW = (w === 'all' || (block ? block.waterSystem === w : r.waterSystem === w));
                return matchP && matchB && matchW;
            });

            // Get predefined addresses
            let filteredAddresses = [];
            targetBlocks.forEach(blk => {
                filteredAddresses = [...filteredAddresses, ...window.store.getAddressesByBlock(blk.id)];
            });
            const predefinedOnly = filteredAddresses.filter(a => !allResidents.some(r => r.address === a.address));

            const totalCount = filteredResidents.length + predefinedOnly.length;
            if (totalCount === 0) {
                return alert('目前篩選條件下無任何住戶或地址');
            }

            if (confirm(`確定要將「${window.store.translateWillingness(resResult)}」一次套用到此範圍內的 ${totalCount} 筆資料，並設為該區預設建議嗎？\n(若已有試水資料將會被覆蓋)`)) {
                
                // 1. Process registered residents
                filteredResidents.forEach(resObj => {
                    window.store.submitWaterTest(resObj.id, resResult);
                });

                // 2. Process predefined addresses
                predefinedOnly.forEach(addrObj => {
                    const blockObj = blocks.find(b => b.id === addrObj.blockId);
                    if (blockObj) {
                        const newRes = window.store.findOrCreateResident('未登錄', '未填', addrObj.address, 'none', { 
                            projectName: blockObj.projectName,
                            blockName: blockObj.blockName,
                            waterSystem: blockObj.waterSystem
                        });
                        window.store.submitWaterTest(newRes.id, resResult);
                    }
                });

                // 3. Set block-level recommendation
                window.store.setBlockRecommendation(p, bName, w, resResult);

                alert(`已完成 ${totalCount} 筆批次填報！`);
                window.renderContractorPage(container, curFilters);
            }
        }
    });
};
