// Mock Data and LocalStorage Store
const INITIAL_DATA = {
    blocks: [
        { id: 'B001', projectName: '台中市污水工程', blockName: 'A區', code: 'L2-1', waterSystem: '水系A', lat: 24.149, lng: 120.652, district: '台中市西區' },
        { id: 'B002', projectName: '台中市污水工程', blockName: 'A區', code: 'L2-2', waterSystem: '水系A', lat: 24.150, lng: 120.653, district: '台中市西區' }
    ],
    residents: [
        { id: 'R001', blockId: 'B001', address: '台北市信義區測試路1號', willingness: 'front', notes: '', name: '張三', phone: '0912345678' },
        { id: 'R002', blockId: 'B001', address: '台北市信義區測試路3號', willingness: 'back', notes: '', name: '李四', phone: '0922333444' },
        { id: 'R003', blockId: 'B001', address: '台北市信義區測試路5號', willingness: 'none', notes: '', name: '王五', phone: '0933555777' }
    ],
    users: [
        { id: 'U001', account: 'admin', password: 'admin123', name: '系統管理員', role: 'admin', status: 'approved' },
        { id: 'U002', account: 'consultant', password: 'password', name: '預設顧問', role: 'consultant', status: 'approved' },
        { id: 'U003', account: 'contractor', password: 'password', name: '預設廠商', role: 'contractor', status: 'approved' }
    ],
    waterTests: [],
    blockRecommendations: [], 
    addresses: [], // { id, blockId, address, district }
    notifications: [],
    disputes: []
};

class AppStore {
    constructor() {
        this.memoryData = null;
        this.init();
    }

    init() {
        try {
            if (!localStorage.getItem('scw_data')) {
                localStorage.setItem('scw_data', JSON.stringify(INITIAL_DATA));
            } else {
                const data = JSON.parse(localStorage.getItem('scw_data'));
                if (!data.blockRecommendations) data.blockRecommendations = [];
                if (!data.addresses) data.addresses = [];
                localStorage.setItem('scw_data', JSON.stringify(data));
            }
        } catch (e) {
            console.warn('LocalStorage not available, using in-memory data');
            this.memoryData = JSON.parse(JSON.stringify(INITIAL_DATA));
        }
    }

    getData() {
        try {
            if (this.memoryData) return this.memoryData;
            const stored = localStorage.getItem('scw_data');
            if (!stored) return INITIAL_DATA;
            const data = JSON.parse(stored);
            // Migration: Add users if not present
            if (!data.users) data.users = INITIAL_DATA.users;
            return data;
        } catch (e) {
            return this.memoryData || INITIAL_DATA;
        }
    }

    saveData(data) {
        try {
            if (this.memoryData) {
                this.memoryData = data;
            } else {
                localStorage.setItem('scw_data', JSON.stringify(data));
            }
            window.dispatchEvent(new CustomEvent('storeUpdated'));
            
            // Auto-sync if cloudUrl is present
            const cloudUrl = localStorage.getItem('scw_cloud_url');
            if (cloudUrl) {
                this.syncToCloud();
            }
        } catch (e) {
            console.error('Save failed:', e);
        }
    }

    getCloudUrl() {
        const hardcodedUrl = 'https://script.google.com/macros/s/AKfycbzFuwM5RxPRbWbqrqzCL7OwCihG_4StZRudU2TzAI0Q_3bW3sCPCOwQrNK2NNtW0GN1/exec';
        return localStorage.getItem('scw_cloud_url') || hardcodedUrl;
    }

    setCloudUrl(url) {
        if (!url) {
            localStorage.removeItem('scw_cloud_url');
        } else {
            localStorage.setItem('scw_cloud_url', url);
        }
    }

    async syncToCloud() {
        const url = this.getCloudUrl();
        if (!url) return { success: false, message: '未設定雲端網址' };
        
        try {
            const data = this.getData();
            const response = await fetch(url, {
                method: 'POST',
                mode: 'no-cors', // Apps Script requires no-cors for simple POST or it fails preflight
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            return { success: true };
        } catch (e) {
            console.error('Cloud Sync failed:', e);
            return { success: false, message: e.message };
        }
    }

    async syncFromCloud() {
        const url = this.getCloudUrl();
        if (!url) return { success: false, message: '未設定雲端網址' };

        try {
            const response = await fetch(url);
            const cloudData = await response.json();
            if (cloudData && typeof cloudData === 'object') {
                this.saveData(cloudData);
                return { success: true };
            }
            return { success: false, message: '回傳資料格式錯誤' };
        } catch (e) {
            console.error('Cloud Download failed:', e);
            return { success: false, message: e.message };
        }
    }

    getBlocks() {
        return this.getData().blocks || [];
    }

    getUsers() {
        return this.getData().users || [];
    }

    getPendingUsers() {
        return this.getUsers().filter(u => u.status === 'pending');
    }

    getResidents() {
        return this.getData().residents || [];
    }

    // User & Auth Methods
    verifyLogin(account, password) {
        const user = this.getData().users.find(u => u.account === account && u.password === password);
        if (!user) return { success: false, message: '帳號或密碼錯誤' };
        if (user.status !== 'approved') return { success: false, message: '您的帳號尚在審核中，請聯繫管理員' };
        return { success: true, user };
    }

    requestAccess(userData) {
        const data = this.getData();
        if (data.users.some(u => u.account === userData.account)) {
            return { success: false, message: '此帳號已存在' };
        }
        const newUser = {
            ...userData,
            id: 'U' + Date.now(),
            status: 'pending'
        };
        data.users.push(newUser);
        this.saveData(data);
        return { success: true };
    }

    getPendingUsers() {
        return this.getData().users.filter(u => u.status === 'pending');
    }

    approveUser(userId) {
        const data = this.getData();
        const user = data.users.find(u => u.id === userId);
        if (user) {
            user.status = 'approved';
            this.saveData(data);
            return true;
        }
        return false;
    }

    deleteUser(userId) {
        const data = this.getData();
        data.users = data.users.filter(u => u.id !== userId);
        this.saveData(data);
        return true;
    }

    deleteResident(residentId) {
        const data = this.getData();
        data.residents = data.residents.filter(r => r.id !== residentId);
        // Also delete related notifications/tests if needed
        data.waterTests = data.waterTests.filter(t => t.residentId !== residentId);
        data.notifications = data.notifications.filter(n => n.userId !== residentId);
        this.saveData(data);
        return true;
    }

    // Resident Methods
    getResidentByPhone(phone) {
        return this.getData().residents.find(r => r.phone === phone);
    }

    getResident(id) {
        return this.getData().residents.find(r => r.id === id);
    }

    findOrCreateResident(name, phone, address = '未填寫', idNumber = '', extra = {}) {
        const data = this.getData();
        
        // Auto-find matching blockId
        const matchingBlock = data.blocks.find(b => 
            b.projectName === extra.projectName && 
            b.blockName === extra.blockName && 
            b.waterSystem === extra.waterSystem
        );
        const bId = matchingBlock ? matchingBlock.id : null;

        // Use Phone + ID as unique key, or Address + Block if dummy data
        let resident = data.residents.find(r => {
            if (phone !== '未填' && phone !== 'N/A' && r.phone === phone) return true;
            if (r.address === address && r.blockId === bId) return true;
            return false;
        });
        
        if (!resident) {
            resident = {
                id: 'R' + Date.now() + Math.random().toString(36).substring(2, 6),
                name,
                phone,
                idNumber,
                blockId: matchingBlock ? matchingBlock.id : null,
                address: address,
                projectName: extra.projectName || '',
                blockName: extra.blockName || '',
                waterSystem: extra.waterSystem || '',
                willingness: 'none',
                notes: '',
                photo: null,
                status: 'pending', // pending, processed
                submissionDate: null,
                processedDate: null
            };
            data.residents.push(resident);
        } else {
            // Update info if record already exists
            if (name && name !== '未登錄') resident.name = name;
            if (phone && phone !== '未填' && phone !== 'N/A') resident.phone = phone;
            if (idNumber && idNumber !== 'none' && idNumber !== 'N/A') resident.idNumber = idNumber;
            resident.address = address;
            if (extra.projectName) resident.projectName = extra.projectName;
            if (extra.blockName) resident.blockName = extra.blockName;
            if (extra.waterSystem) resident.waterSystem = extra.waterSystem;
            if (matchingBlock) resident.blockId = matchingBlock.id;
        }
        this.saveData(data);
        return resident;
    }

    setBlockRecommendation(projectName, blockName, waterSystem, result) {
        const data = this.getData();
        const idx = data.blockRecommendations.findIndex(br => 
            br.projectName === projectName && 
            br.blockName === blockName && 
            br.waterSystem === waterSystem
        );
        if (idx > -1) {
            data.blockRecommendations[idx].result = result;
        } else {
            data.blockRecommendations.push({ projectName, blockName, waterSystem, result });
        }
        this.saveData(data);
    }

    updateResident(id, updates) {
        const data = this.getData();
        const idx = data.residents.findIndex(r => r.id === id);
        if (idx !== -1) {
            data.residents[idx] = { ...data.residents[idx], ...updates };
            this.saveData(data);
            return true;
        }
        return false;
    }
    deleteResident(id) {
        const data = this.getData();
        data.residents = data.residents.filter(r => r.id !== id);
        data.waterTests = data.waterTests.filter(t => t.residentId !== id);
        data.notifications = data.notifications.filter(n => n.userId !== id);
        this.saveData(data);
        return true;
    }

    // Block Methods
    getBlocks() {
        return this.getData().blocks;
    }
    addBlock(block) {
        const data = this.getData();
        block.id = 'B' + Date.now();
        if (!block.totalHouseholds) block.totalHouseholds = 0;
        data.blocks.push(block);
        this.saveData(data);
    }
    updateBlock(id, updated) {
        const data = this.getData();
        const idx = data.blocks.findIndex(b => b.id === id);
        if(idx !== -1) {
            data.blocks[idx] = { ...data.blocks[idx], ...updated };
            this.saveData(data);
        }
    }
    deleteBlock(id) {
        const data = this.getData();
        data.blocks = data.blocks.filter(b => b.id !== id);
        data.residents.forEach(r => { if (r.blockId === id) r.blockId = null; });
        this.saveData(data);
    }

    getResidentsByBlock(blockId) {
        return this.getData().residents.filter(r => r.blockId === blockId);
    }

    getAddressesByBlock(blockId) {
        return this.getData().addresses.filter(a => a.blockId === blockId);
    }

    importAddresses(blockId, addressList) {
        const data = this.getData();
        const existing = data.addresses.filter(a => a.blockId === blockId).map(a => a.address);
        addressList.forEach(addr => {
            if (addr && !existing.includes(addr)) {
                data.addresses.push({
                    id: 'A' + Date.now() + Math.random().toString(36).substr(2, 5),
                    blockId,
                    address: addr.trim()
                });
            }
        });
        this.saveData(data);
    }

    deleteAddress(id) {
        const data = this.getData();
        data.addresses = data.addresses.filter(a => a.id !== id);
        this.saveData(data);
    }

    batchDeleteAddresses(ids) {
        const data = this.getData();
        data.addresses = data.addresses.filter(a => !ids.includes(a.id));
        this.saveData(data);
    }

    getAllResidents() {
        return this.getData().residents;
    }
    submitWillingness(id, willingness, notes) {
        const data = this.getData();
        const idx = data.residents.findIndex(r => r.id === id);
        if(idx !== -1) {
            data.residents[idx].willingness = willingness;
            data.residents[idx].notes = notes;
            this.saveData(data);
        }
    }

    // Contractor Methods
    submitWaterTest(residentId, result) {
        const data = this.getData();
        data.waterTests.push({ residentId, result, date: new Date().toISOString() });
        this.saveData(data);
        this.compareAndNotify(residentId, result);
    }

    compareAndNotify(residentId, testResult) {
        const data = this.getData();
        const resident = data.residents.find(r => r.id === residentId);
        
        if (resident && resident.willingness !== 'none' && resident.willingness !== testResult) {
            const msg = `【系統通知】您登記的接管意願為「${this.translateWillingness(resident.willingness)}」，但廠商試水結果建議為「${this.translateWillingness(testResult)}」。請至平台確認後續方案或提出協商。`;
            this.addNotification(residentId, msg);
            console.log(`[Mock SMS Sent to ${resident.phone}]: ${msg}`);
        }
    }

    translateWillingness(w) {
        const map = { 
            front: '前巷', 
            back: '後巷', 
            side: '側巷', 
            side_front: '側(前)',
            side_back: '側(後)',
            none: '未表達',
            no_opinion: '無意見/依多數' 
        };
        return map[w] || w;
    }

    // Notifications
    getNotifications(userId) {
        return this.getData().notifications.filter(n => n.userId === userId).sort((a,b) => new Date(b.date) - new Date(a.date));
    }
    addNotification(userId, message) {
        const data = this.getData();
        data.notifications.push({
            id: Date.now(),
            userId,
            message,
            date: new Date().toISOString(),
            read: false
        });
        this.saveData(data);
    }
    markNotificationsRead(userId) {
        const data = this.getData();
        data.notifications.forEach(n => {
            if(n.userId === userId) n.read = true;
        });
        this.saveData(data);
    }

    // Stats
    getBlockStats(blockId) {
        const data = this.getData();
        const block = data.blocks.find(b => b.id === blockId);
        const residents = data.residents.filter(r => r.blockId === blockId);
        
        const stats = {
            front: residents.filter(r => r.willingness === 'front').length,
            back: residents.filter(r => r.willingness === 'back').length,
            side_front: residents.filter(r => r.willingness === 'side_front').length,
            side_back: residents.filter(r => r.willingness === 'side_back').length,
            no_opinion: residents.filter(r => r.willingness === 'no_opinion').length,
            none: residents.filter(r => !r.willingness || r.willingness === 'none').length
        };
        
        const expectedTotal = block ? (parseInt(block.totalHouseholds) || 0) : 0;
        const expressedCount = stats.front + stats.back + stats.side_front + stats.side_back + stats.no_opinion;
        stats.unexpressed = Math.max(stats.none, expectedTotal - expressedCount);
        stats.total = Math.max(expectedTotal, expressedCount + stats.unexpressed);
        
        return stats;
    }
}

window.store = new AppStore();
