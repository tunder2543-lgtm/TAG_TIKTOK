document.addEventListener('DOMContentLoaded', () => {
    let supabase = null;

    // ตรวจสอบว่า Supabase CDN โหลดหรือเปล่า
    if (typeof window.supabase !== 'undefined' && typeof CONFIG !== 'undefined') {
        supabase = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
        console.log("Supabase Cloud loaded successfully.");
    } else {
        console.warn("Supabase CDN failed to load or Config is missing. App is in OFFLINE mode.");
    }

    // Elements
    const createView = document.getElementById('createView');
    const historyView = document.getElementById('historyView');
    const navCreateBtn = document.getElementById('navCreateBtn');
    const navHistoryBtn = document.getElementById('navHistoryBtn');
    
    const saveCloudBtn = document.getElementById('saveCloudBtn');
    const saveModal = document.getElementById('saveModal');
    const closeSaveModalBtn = document.getElementById('closeSaveModalBtn');
    const confirmSaveCloudBtn = document.getElementById('confirmSaveCloudBtn');
    const saveTitleInput = document.getElementById('saveTitleInput');
    const saveDateInput = document.getElementById('saveDateInput');
    const btnLoadHistory = document.getElementById('btnLoadHistory');

    // SPA Logic (สลับหน้าต่าง)
    if (navCreateBtn && navHistoryBtn) {
        navCreateBtn.addEventListener('click', () => {
            createView.classList.remove('hidden');
            createView.classList.add('flex');
            historyView.classList.add('hidden');
            historyView.classList.remove('flex');
            navCreateBtn.className = "px-5 py-2.5 bg-blue-600 text-white rounded-xl shadow-sm font-bold hover:bg-blue-700 transition";
            navHistoryBtn.className = "px-5 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl shadow-sm font-bold transition";
        });
        
        navHistoryBtn.addEventListener('click', () => {
            historyView.classList.remove('hidden');
            historyView.classList.add('flex');
            createView.classList.add('hidden');
            createView.classList.remove('flex');
            navHistoryBtn.className = "px-5 py-2.5 bg-blue-600 text-white rounded-xl shadow-sm font-bold hover:bg-blue-700 transition";
            navCreateBtn.className = "px-5 py-2.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl shadow-sm font-bold transition";
            
            populateHistoryFilters();
            if(supabase) loadHistory();
        });
    }

    // การบันทึกข้อมูลเข้า Cloud
    if (saveCloudBtn) {
        saveCloudBtn.addEventListener('click', () => {
            if (!supabase) return alert("ฟีเจอร์คลาวด์ยังไม่พร้อมใช้งาน (ทำงานโหมดออฟไลน์อยู่)");
            
            // ใช้เวลาปัจจุบัน
            saveDateInput.value = new Date().toISOString().split('T')[0];
            saveTitleInput.value = '';
            
            saveModal.style.zIndex = '70';
            saveModal.classList.remove('hidden', 'pointer-events-none');
            saveModal.classList.add('flex', 'pointer-events-auto');
            setTimeout(() => {
                saveModal.classList.remove('opacity-0');
                saveModal.querySelector('.inner-modal').classList.remove('scale-95');
            }, 10);
        });
    }

    if (closeSaveModalBtn) {
        closeSaveModalBtn.addEventListener('click', () => {
            saveModal.classList.add('opacity-0', 'pointer-events-none');
            saveModal.classList.remove('pointer-events-auto');
            saveModal.querySelector('.inner-modal').classList.add('scale-95');
            setTimeout(() => {
                saveModal.classList.add('hidden');
                saveModal.classList.remove('flex');
                saveModal.style.zIndex = '-1';
            }, 200);
        });
    }

    if (confirmSaveCloudBtn) {
        confirmSaveCloudBtn.addEventListener('click', async () => {
            if (!supabase) return alert("ไม่สามารถดึงข้อมูลคลาวด์ได้ขณะนี้");
            if (!saveTitleInput.value || !saveDateInput.value) return alert('กรุณากรอกชื่อรายการและข้อมูลวันที่');
            
            const fileToUpload = window.globalCurrentFile;
            if (!fileToUpload) {
                const proceed = confirm("คุณไม่ได้เลือกลากไฟล์ Excel ต้นฉบับมาวาง (มีแต่ข้อมูลตาราง) ต้องการอัปโหลดแค่ตารางโดยไม่มีไฟล์ใช่หรือไม่?");
                if (!proceed) return;
            }

            const title = saveTitleInput.value;
            const dateStr = saveDateInput.value; 
            const [year, month, day] = dateStr.split('-');
            
            // อ่านค่าตารางจาก window.globalPivotData ที่ export มาจาก index.html
            const currentData = window.globalPivotData;
            
            confirmSaveCloudBtn.disabled = true;
            confirmSaveCloudBtn.innerText = "กำลังอัปโหลด...";
            
            try {
                let fileUrl = null;
                
                // 1. อัปโหลดไฟล์ไปที่ Storage Bucket ถ้ามีไฟล์
                if (fileToUpload) {
                    const fileExt = fileToUpload.name.split('.').pop() || 'xlsx';
                    // สุ่มชื่อไฟล์ป้องกันชื่อทับกัน
                    const fileName = `excel_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
                    const filePath = `${year}/${month}/${fileName}`;
                    
                    const { error: uploadError } = await supabase.storage
                        .from('excel_files') // ต้องไปสร้าง Bucket 'excel_files' แบบ Public ใน Supabase
                        .upload(filePath, fileToUpload);
                        
                    if (uploadError) throw new Error("อัปโหลดไฟล์ Excel ลง Bucket ไม่สำเร็จ: " + uploadError.message + " (อย่าลืมสร้าง Bucket 'excel_files' เป็นแบบ Public ด้วยนะครับ)");
                    
                    // ดึง Link แบบ Public
                    const { data: publicUrlData } = supabase.storage
                        .from('excel_files')
                        .getPublicUrl(filePath);
                    
                    fileUrl = publicUrlData.publicUrl;
                }

                // 2. บันทึกลงฐานข้อมูล (Database)
                const payload = {
                    title: title,
                    report_date: dateStr,
                    report_year: year,
                    report_month: month,
                    report_day: day,
                    pivot_data: currentData,
                    file_url: fileUrl // เก็บ Link ไว้ให้โหลดทีหลัง
                };
                
                const { error: dbError } = await supabase.from('sales_reports').insert([payload]);
                if (dbError) throw dbError;
                
                alert("บันทึกข้อมูลตาราง และอัปโหลดไฟล์ Excel ขึ้นคลาวด์เรียบร้อยแล้ว!");
                closeSaveModalBtn.click();
            } catch (err) {
                console.error(err);
                alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล: " + (err.message || 'Unknown Error'));
            } finally {
                confirmSaveCloudBtn.disabled = false;
                confirmSaveCloudBtn.innerText = "อัปโหลด";
            }
        });
    }

    // ตัวกรองประวัติการหา
    function populateHistoryFilters() {
        const ySelect = document.getElementById('filterYear');
        const dSelect = document.getElementById('filterDay');
        if (ySelect && ySelect.options.length <= 1) {
            const currentYear = new Date().getFullYear();
            for (let y = currentYear; y >= currentYear - 5; y--) {
                ySelect.innerHTML += `<option value="${y}">${y}</option>`;
            }
        }
        if (dSelect && dSelect.options.length <= 1) {
            for (let d = 1; d <= 31; d++) {
                const dd = String(d).padStart(2, '0');
                dSelect.innerHTML += `<option value="${dd}">${dd}</option>`;
            }
        }
    }

    if (btnLoadHistory) {
        btnLoadHistory.addEventListener('click', loadHistory);
    }

    async function loadHistory() {
        if (!supabase) return alert("เชื่อมต่อฐานข้อมูลคลาวด์ไม่ได้ โปรดตรวจสอบอินเทอร์เน็ต");
        
        const tBody = document.getElementById('historyTableBody');
        tBody.innerHTML = '<tr><td colspan="4" class="p-8 text-center text-slate-500 font-bold">กำลังโหลดข้อมูลจาก Cloud...</td></tr>';
        
        const filterYear = document.getElementById('filterYear').value;
        const filterMonth = document.getElementById('filterMonth').value;
        const filterDay = document.getElementById('filterDay').value;
        
        let query = supabase.from('sales_reports').select('id, title, report_date, created_at, file_url').order('report_date', { ascending: false });
        
        if (filterYear) query = query.eq('report_year', filterYear);
        if (filterMonth) query = query.eq('report_month', filterMonth);
        if (filterDay) query = query.eq('report_day', filterDay);
        
        try {
            const { data, error } = await query.limit(50);
            if (error) throw error;
            
            if (data.length === 0) {
                tBody.innerHTML = '<tr><td colspan="4" class="p-8 text-center text-slate-500">ไม่พบรายการข้อมูลที่ตรงกับเงื่อนไข...</td></tr>';
                return;
            }
            
            tBody.innerHTML = data.map(row => {
                const rd = new Date(row.report_date).toLocaleDateString('th-TH');
                const uploadTime = new Date(row.created_at).toLocaleString('th-TH');
                
                // ปุ่มไฟล์: ดูออนไลน์ และ ดาวน์โหลด
                let fileButtons = '';
                if (row.file_url) {
                    fileButtons = `
                        <div class="inline-flex gap-1 mb-2 md:mb-0 md:mr-1">
                            <a href="https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(row.file_url)}" 
                               target="_blank" rel="noopener noreferrer" 
                               title="ดูไฟล์ออนไลน์ (New Tab)"
                               class="px-2.5 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 font-bold rounded-lg text-[10px] transition-colors flex items-center gap-1 border border-blue-100">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                ดูออนไลน์
                            </a>
                            <a href="${row.file_url}" 
                               download 
                               title="ดาวน์โหลดไฟล์ลงเครื่อง"
                               class="px-2.5 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 font-bold rounded-lg text-[10px] transition-colors flex items-center gap-1 border border-green-100">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                                ดาวน์โหลด
                            </a>
                        </div>
                    `;
                } else {
                    fileButtons = `
                        <span class="px-2.5 py-1.5 bg-slate-50 text-slate-400 font-bold rounded-lg text-[10px] mb-2 md:mb-0 md:mr-1 inline-flex items-center gap-1 border border-slate-100">
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg> 
                             ไม่มีไฟล์
                        </span>
                    `;
                }
                       
                return `
                    <tr class="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                        <td class="p-4 font-bold text-slate-700">${rd}</td>
                        <td class="p-4 font-bold text-blue-700">${row.title}</td>
                        <td class="p-4 text-xs text-slate-500">${uploadTime}</td>
                        <td class="p-4 text-center whitespace-nowrap">
                            ${fileButtons}
                            <button onclick="window.loadRemotePivot('${row.id}')" class="px-2.5 py-1.5 bg-slate-800 text-white hover:bg-slate-900 font-bold rounded-lg text-[10px] transition-colors inline-flex items-center gap-1 shadow-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="3" y1="9" x2="21" y2="9"/></svg> เปิดตาราง
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');
            
        } catch (err) {
            console.error(err);
            tBody.innerHTML = `<tr><td colspan="4" class="p-8 text-center text-red-500 font-bold">Error loading history: ${err.message}</td></tr>`;
        }
    }

    // ฟังชั่นเปิดดูข้อมูลจาก Cloud
    window.loadRemotePivot = async function(id) {
        if (!supabase) return;
        try {
            // ไปหน้าสร้าง
            if(navCreateBtn) navCreateBtn.click(); 
            
            // สั่งเคลียร์ UI และเตรียมโหลด (ฟังก์ชันนี้ประกาศใน index.html)
            if(window.prepRemoteLoad) window.prepRemoteLoad();
            
            const { data, error } = await supabase.from('sales_reports').select('pivot_data').eq('id', id).single();
            if (error) throw error;
            
            // ส่งข้อมูลกลับไปเรนเดอร์ใน index.html
            if(window.applyRemoteData) window.applyRemoteData(data.pivot_data);
            
        } catch (err) {
            console.error(err);
            alert("ไม่สามารถดึงข้อมูลตารางได้: " + err.message);
        }
    };
});
