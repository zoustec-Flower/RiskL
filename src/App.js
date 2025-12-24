import React, { useState, useRef, useEffect } from 'react';
import { Plus, Trash2, Edit, Save, Download, Upload, FileText, Info, X, AlertTriangle, FolderGit2 } from 'lucide-react';

// --- 資料定義 ---

const DEPARTMENTS = {
  "專案部": ["Kevin", "花花", "芊穎", "Betty", "Ruby"],
  "業務部": ["Jenny", "Alan", "Wales", "Lucas"],
  "業務支援部": ["巧芸", "Ria", "Joy", "Iris"],
  "技術部": ["Ryan", "Michael", "Alen"]
};

const SEVERITY_DEFINITIONS = [
  { level: 1, label: "輕微 (Insignificant)", desc: "對專案目標幾乎無影響，可忽略的成本或時間增加。" },
  { level: 2, label: "小 (Minor)", desc: "輕微影響專案進度 (<5%) 或成本，內部可自行解決。" },
  { level: 3, label: "中 (Moderate)", desc: "明顯延遲或成本增加，需動用預備金，影響客戶滿意度。" },
  { level: 4, label: "大 (Major)", desc: "嚴重延遲，成本大幅超支，主要交付物無法達成，需高層介入。" },
  { level: 5, label: "嚴重 (Catastrophic)", desc: "專案失敗，極大的財務損失或法律責任，商譽嚴重受損。" }
];

const PROBABILITY_DEFINITIONS = [
  { level: 1, label: "極低 (Rare)", desc: "幾乎不可能發生 (<10%)。" },
  { level: 2, label: "低 (Unlikely)", desc: "不太可能發生，但在特定情況下可能出現 (10-30%)。" },
  { level: 3, label: "中 (Possible)", desc: "有可能發生，是一般性的風險 (31-60%)。" },
  { level: 4, label: "高 (Likely)", desc: "很有可能發生，需高度關注 (61-90%)。" },
  { level: 5, label: "極高 (Almost Certain)", desc: "幾乎確定會發生 (>90%)。" }
];

// --- 輔助函式 ---

const calculateRiskScore = (severity, probability) => severity * probability;

const getRiskLevel = (score) => {
  if (score >= 15) return { label: "極高風險 (Critical)", color: "bg-red-100 text-red-800 border-red-200", indicator: "red" };
  if (score >= 10) return { label: "高風險 (High)", color: "bg-orange-100 text-orange-800 border-orange-200", indicator: "orange" };
  if (score >= 5) return { label: "中度風險 (Medium)", color: "bg-yellow-100 text-yellow-800 border-yellow-200", indicator: "yellow" };
  return { label: "低風險 (Low)", color: "bg-green-100 text-green-800 border-green-200", indicator: "green" };
};

// 格式化日期為 YYYYMMDD (用於 ID 編碼)
const getDateCode = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
};

// --- 日期標準化工具 (修正日期格式問題) ---
const standardizeDate = (val) => {
  const today = new Date();
  const todayStr = `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}`;

  if (!val) return todayStr;

  try {
    // 狀況 1: 處理 Excel 匯入的序列值 (例如 45274)
    if (typeof val === 'number') {
      // Excel 的基準日是 1899/12/30，JS 是 1970/1/1，兩者相差 25569 天
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
    }

    // 狀況 2: 處理字串 (例如 "2023-12-14" 或 "2023/12/14")
    if (typeof val === 'string') {
      const date = new Date(val);
      if (!isNaN(date.getTime())) {
         return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
      }
      // 萬一 new Date 解析失敗但它是字串，嘗試簡單替換
      return val.replace(/-/g, '/');
    }
  } catch (e) {
    console.error("日期解析錯誤", e);
    return todayStr;
  }
  
  return todayStr;
};

// --- 主組件 ---

export default function RiskRegisterApp() {
  const [risks, setRisks] = useState([]);
  const [projectName, setProjectName] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // 刪除確認視窗的狀態
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);

  const [isLegendOpen, setIsLegendOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const fileInputRef = useRef(null);

  // 動態載入 xlsx-js-style
  useEffect(() => {
    const script = document.createElement('script');
    script.src = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    }
  }, []);

  // 表單狀態
  const [formData, setFormData] = useState({
    description: '',
    impact: '',
    severity: 1,
    probability: 1,
    trigger: '',
    response: '',
    department: '專案部',
    owner: ''
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'department') {
        setFormData(prev => ({
            ...prev,
            department: value,
            owner: DEPARTMENTS[value][0] || ''
        }));
    } else {
        setFormData(prev => ({
            ...prev,
            [name]: (name === 'severity' || name === 'probability') ? parseInt(value) : value
        }));
    }
  };

  const openModal = (risk = null) => {
    if (risk) {
      setEditingId(risk.id);
      setFormData(risk);
    } else {
      setEditingId(null);
      setFormData({
        description: '',
        impact: '',
        severity: 3,
        probability: 3,
        trigger: '',
        response: '',
        department: '專案部',
        owner: DEPARTMENTS['專案部'][0]
      });
    }
    setIsModalOpen(true);
  };

  const generateNewRiskId = (currentId) => {
    const todayCode = getDateCode(new Date());

    if (currentId && currentId.startsWith(todayCode)) {
      return currentId;
    }

    const todayIds = risks
      .map(r => r.id)
      .filter(id => id && id.startsWith(todayCode));
    
    let maxSeq = 0;
    todayIds.forEach(id => {
      const parts = id.split('-');
      if (parts.length === 2) {
        const seq = parseInt(parts[1], 10);
        if (!isNaN(seq) && seq > maxSeq) {
          maxSeq = seq;
        }
      }
    });

    const newSeq = String(maxSeq + 1).padStart(3, '0');
    return `${todayCode}-${newSeq}`;
  };

  const handleSave = () => {
    const score = calculateRiskScore(formData.severity, formData.probability);
    const newId = generateNewRiskId(editingId);
    
    const newRisk = {
      ...formData,
      id: newId,
      score: score,
      // 使用標準化日期函數，確保新增時也是 YYYY/MM/DD 格式
      lastUpdated: standardizeDate(new Date()) 
    };

    if (editingId) {
      setRisks(risks.map(r => r.id === editingId ? newRisk : r));
    } else {
      setRisks([...risks, newRisk]);
    }
    setIsModalOpen(false);
  };

  // 刪除邏輯
  const handleDeleteClick = (id) => {
    setDeleteTargetId(id);
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (deleteTargetId) {
      setRisks(risks.filter(r => r.id !== deleteTargetId));
      setDeleteTargetId(null);
    }
    setIsDeleteModalOpen(false);
  };

  // --- 匯出/匯入功能 ---

  const exportToExcel = () => {
    if (!window.XLSX) {
      alert("Excel 功能尚未載入完成，請稍後再試。");
      return;
    }
    const XLSX = window.XLSX;
    
    const sortedRisks = [...risks].sort((a, b) => b.id.localeCompare(a.id));

    const exportData = sortedRisks.map(r => ({
      "風險ID": r.id,
      "風險描述": r.description,
      "影響說明": r.impact,
      "嚴重性(1-5)": r.severity,
      "可能性(1-5)": r.probability,
      "風險評分": r.score,
      "風險等級": getRiskLevel(r.score).label,
      "觸發條件": r.trigger,
      "規劃回應": r.response,
      "負責部門": r.department,
      "負責人": r.owner,
      "更新日期": r.lastUpdated // 已經在匯入或儲存時標準化過了
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);

    const wscols = [
      { wch: 15 },
      { wch: 30 },
      { wch: 30 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 20 },
      { wch: 25 },
      { wch: 25 },
      { wch: 12 },
      { wch: 10 },
      { wch: 12 },
    ];
    ws['!cols'] = wscols;

    const range = XLSX.utils.decode_range(ws['!ref']);
    
    const styles = {
      header: {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "4472C4" } },
        alignment: { horizontal: "center", vertical: "center" }
      },
      critical: {
        fill: { fgColor: { rgb: "FFC7CE" } },
        font: { color: { rgb: "9C0006" } }
      },
      high: {
        fill: { fgColor: { rgb: "FFEB9C" } },
        font: { color: { rgb: "9C5700" } }
      },
      medium: {
        fill: { fgColor: { rgb: "FFFFCC" } },
        font: { color: { rgb: "9C6500" } }
      },
      low: {
        fill: { fgColor: { rgb: "C6EFCE" } },
        font: { color: { rgb: "006100" } }
      },
      center: {
        alignment: { horizontal: "center" }
      }
    };

    for (let R = range.s.r; R <= range.e.r; ++R) {
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
        if (!ws[cellAddress]) continue;

        if (R === 0) {
          ws[cellAddress].s = styles.header;
        } 
        else {
          const centerCols = [0, 3, 4, 5, 6, 11]; 
          if (centerCols.includes(C)) {
             ws[cellAddress].s = { ...ws[cellAddress].s, ...styles.center };
          }

          if (C === 6) {
            const scoreAddress = XLSX.utils.encode_cell({ r: R, c: 5 });
            const scoreCell = ws[scoreAddress];
            
            if (scoreCell) {
              const score = parseInt(scoreCell.v);
              let styleToApply = styles.low;
              
              if (score >= 15) styleToApply = styles.critical;
              else if (score >= 10) styleToApply = styles.high;
              else if (score >= 5) styleToApply = styles.medium;

              ws[cellAddress].s = { ...styles.center, ...styleToApply };
            }
          }
        }
      }
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "風險登錄表");

    const safeProjectName = projectName.trim() || "專案";
    const dateStr = getDateCode(new Date());
    const fileName = `${safeProjectName}-風險登錄表-${dateStr}.xlsx`;

    XLSX.writeFile(wb, fileName);
  };

  const handleImportClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = (e) => {
    if (!window.XLSX) {
      alert("Excel 功能尚未載入完成，請稍後再試。");
      return;
    }
    const XLSX = window.XLSX;
    const file = e.target.files[0];
    if (!file) return;

    const fileName = file.name;
    if (fileName.includes("-風險登錄表-")) {
      const extractedName = fileName.split("-風險登錄表-")[0];
      if (extractedName && extractedName !== "專案") {
        setProjectName(extractedName);
      }
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const data = XLSX.utils.sheet_to_json(ws);

        const formattedData = data.map((item, index) => {
          // 修正：支援更多元的欄位名稱
          const sev = parseInt(item["嚴重性(1-5)"] || item["S"] || item["S (1-5)"]) || 1;
          const prob = parseInt(item["可能性(1-5)"] || item["P"] || item["P (1-5)"]) || 1;
          
          return {
            id: item["風險ID"] || item["風險編號"] || `${getDateCode(new Date())}-${String(index + 1).padStart(3, '0')}`,
            description: item["風險描述"] || "",
            impact: item["影響說明"] || "",
            severity: sev,
            probability: prob,
            score: sev * prob,
            // 修正：支援「觸發條件」與「風險觸發條件 (Trigger)」
            trigger: item["觸發條件"] || item["風險觸發條件 (Trigger)"] || "",
            // 修正：支援「規劃回應」、「規劃回應 (Contingency Plan)」與「預計回應規劃 (Contingency Plan)」
            response: item["規劃回應"] || item["規劃回應 (Contingency Plan)"] || item["預計回應規劃 (Contingency Plan)"] || "",
            department: item["負責部門"] || "專案部",
            owner: item["負責人"] || "",
            // 修正：在匯入時就統一標準化日期格式
            lastUpdated: standardizeDate(item["更新日期"]) 
          };
        });

        setRisks(formattedData);
        alert(`成功匯入 ${formattedData.length} 筆資料`);
      } catch (error) {
        console.error(error);
        alert("匯入失敗，請確認檔案格式正確。");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = ''; 
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".xlsx, .xls"
        className="hidden"
      />

      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* 標題與專案設定區 */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-end gap-4 print:shadow-none">
          <div className="w-full md:w-auto">
             <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="text-orange-500" size={32} />
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">專案風險登錄表</h1>
                  <p className="text-gray-500 text-sm">Risk Register Management System</p>
                </div>
             </div>
             
             <div className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg border border-gray-200 w-full md:w-96">
                <FolderGit2 className="text-gray-400" size={20} />
                <input 
                  type="text" 
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="請輸入專案名稱 (用於匯出檔名)"
                  className="bg-transparent border-none outline-none w-full text-gray-700 font-medium placeholder-gray-400"
                />
             </div>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden w-full md:w-auto justify-end">
             <button
              onClick={() => setIsLegendOpen(!isLegendOpen)}
              className="px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 flex items-center gap-2 transition-colors"
            >
              <Info size={18} /> 評分說明
            </button>
            <button
              onClick={handleImportClick}
              className="px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 flex items-center gap-2 transition-colors"
            >
              <Upload size={18} /> 匯入 Excel
            </button>
            <button
              onClick={exportToExcel}
              className="px-4 py-2 text-green-600 bg-green-50 rounded-lg hover:bg-green-100 flex items-center gap-2 transition-colors"
            >
              <Download size={18} /> 匯出 Excel
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 text-purple-600 bg-purple-50 rounded-lg hover:bg-purple-100 flex items-center gap-2 transition-colors"
            >
              <FileText size={18} /> 另存 PDF
            </button>
            <button
              onClick={() => openModal()}
              className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-sm transition-colors"
            >
              <Plus size={18} /> 新增風險
            </button>
          </div>
        </div>

        {/* 評分說明區塊 */}
        {isLegendOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white p-6 rounded-lg shadow-sm border border-gray-100 animate-in fade-in slide-in-from-top-4 print:hidden">
            <div>
              <h3 className="font-bold text-gray-700 mb-2 border-b pb-1">嚴重性 (Severity) 等級 1-5</h3>
              <ul className="space-y-2 text-sm">
                {SEVERITY_DEFINITIONS.map(d => (
                  <li key={d.level}><span className="font-semibold text-gray-900">{d.level} - {d.label}:</span> <span className="text-gray-600">{d.desc}</span></li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-gray-700 mb-2 border-b pb-1">可能性 (Probability) 等級 1-5</h3>
              <ul className="space-y-2 text-sm">
                {PROBABILITY_DEFINITIONS.map(d => (
                  <li key={d.level}><span className="font-semibold text-gray-900">{d.level} - {d.label}:</span> <span className="text-gray-600">{d.desc}</span></li>
                ))}
              </ul>
            </div>
            <div className="md:col-span-2 mt-2 pt-2 border-t text-sm text-gray-500">
              <span className="font-bold">計算公式：</span> 風險評分 = 嚴重性 × 可能性。
              <span className="ml-4"><span className="inline-block w-3 h-3 bg-red-500 rounded-full mr-1"></span>15-25 (極高)</span>
              <span className="ml-4"><span className="inline-block w-3 h-3 bg-orange-500 rounded-full mr-1"></span>10-14 (高)</span>
              <span className="ml-4"><span className="inline-block w-3 h-3 bg-yellow-500 rounded-full mr-1"></span>5-9 (中)</span>
              <span className="ml-4"><span className="inline-block w-3 h-3 bg-green-500 rounded-full mr-1"></span>1-4 (低)</span>
            </div>
          </div>
        )}

        {/* 風險列表表格 */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden print:border-0 print:shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 text-gray-700 border-b border-gray-200 print:bg-gray-100">
                <tr>
                  <th className="p-4 font-semibold text-sm w-32 text-center">風險ID</th>
                  <th className="p-4 font-semibold text-sm min-w-[200px]">風險描述</th>
                  <th className="p-4 font-semibold text-sm min-w-[200px]">影響說明</th>
                  <th className="p-4 font-semibold text-sm w-16 text-center" title="嚴重性">S</th>
                  <th className="p-4 font-semibold text-sm w-16 text-center" title="可能性">P</th>
                  <th className="p-4 font-semibold text-sm w-24 text-center">評分</th>
                  <th className="p-4 font-semibold text-sm min-w-[150px]">觸發條件</th>
                  <th className="p-4 font-semibold text-sm min-w-[200px]">規劃回應</th>
                  <th className="p-4 font-semibold text-sm min-w-[120px]">負責人</th>
                  <th className="p-4 font-semibold text-sm w-24 text-center print:hidden">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {risks.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="p-8 text-center text-gray-400">
                      目前沒有風險資料，請輸入專案名稱並點擊「新增風險」或「匯入 Excel」開始建立。
                    </td>
                  </tr>
                ) : (
                  risks.sort((a, b) => b.score - a.score).map((risk, index) => {
                    const riskLevel = getRiskLevel(risk.score);
                    return (
                      <tr key={risk.id} className="hover:bg-gray-50 group print:break-inside-avoid">
                        <td className="p-4 text-sm text-center text-gray-500 font-mono">{risk.id}</td>
                        <td className="p-4 text-sm text-gray-800 font-medium">{risk.description}</td>
                        <td className="p-4 text-sm text-gray-600">{risk.impact}</td>
                        <td className="p-4 text-sm text-center font-mono">{risk.severity}</td>
                        <td className="p-4 text-sm text-center font-mono">{risk.probability}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-bold border ${riskLevel.color}`}>
                            {risk.score}
                          </span>
                        </td>
                        <td className="p-4 text-sm text-gray-600">{risk.trigger}</td>
                        <td className="p-4 text-sm text-gray-600">{risk.response}</td>
                        <td className="p-4 text-sm">
                          <div className="font-medium text-gray-800">{risk.owner}</div>
                          <div className="text-xs text-gray-400">{risk.department}</div>
                        </td>
                        <td className="p-4 text-center print:hidden">
                          <div className="flex justify-center gap-2">
                            <button onClick={() => openModal(risk)} className="p-1 text-blue-600 hover:bg-blue-50 rounded" title="編輯">
                              <Edit size={16} />
                            </button>
                            <button onClick={() => handleDeleteClick(risk.id)} className="p-1 text-red-600 hover:bg-red-50 rounded" title="刪除">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 頁尾 */}
        <div className="text-center text-gray-400 text-xs mt-8 print:hidden">
          Risk Master System &copy; {new Date().getFullYear()} - 建議使用 Chrome 瀏覽器並透過「列印 {'>'} 另存 PDF」輸出報告
        </div>
      </div>

      {/* 新增/編輯 Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm print:hidden">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-6 border-b sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-gray-800">
                {editingId ? '編輯風險項目' : '新增風險項目'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* 第一行：描述與影響 */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">風險描述 (Risk Description)</label>
                  <input
                    type="text"
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="例如：供應商無法如期交付關鍵零件"
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">影響說明 (Impact Description)</label>
                  <textarea
                    name="impact"
                    value={formData.impact}
                    onChange={handleInputChange}
                    placeholder="例如：導致專案整體時程延後2週"
                    rows="2"
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  ></textarea>
                </div>
              </div>

              {/* 第二行：評分 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50 p-4 rounded-lg">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">嚴重性 (Severity) 1-5</label>
                  <select
                    name="severity"
                    value={formData.severity}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    {SEVERITY_DEFINITIONS.map(opt => (
                      <option key={opt.level} value={opt.level}>{opt.level} - {opt.label}</option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">{SEVERITY_DEFINITIONS.find(s => s.level === formData.severity)?.desc}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">可能性 (Probability) 1-5</label>
                  <select
                    name="probability"
                    value={formData.probability}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    {PROBABILITY_DEFINITIONS.map(opt => (
                      <option key={opt.level} value={opt.level}>{opt.level} - {opt.label}</option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">{PROBABILITY_DEFINITIONS.find(p => p.level === formData.probability)?.desc}</p>
                </div>
              </div>

              {/* 即時評分預覽 */}
              <div className="flex justify-between items-center px-4 py-2 bg-blue-50 rounded-md border border-blue-100">
                <span className="text-sm text-gray-600">預估評分：</span>
                <div className="flex items-center gap-3">
                   <span className="font-bold text-2xl text-gray-800">{formData.severity * formData.probability}</span>
                   <span className={`px-2 py-1 rounded text-xs font-bold ${getRiskLevel(formData.severity * formData.probability).color}`}>
                     {getRiskLevel(formData.severity * formData.probability).label}
                   </span>
                </div>
              </div>

              {/* 第三行：觸發與回應 */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">觸發條件 (Trigger)</label>
                  <input
                    type="text"
                    name="trigger"
                    value={formData.trigger}
                    onChange={handleInputChange}
                    placeholder="例如：收到供應商的延遲通知信"
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">規劃回應 (Planned Response)</label>
                  <textarea
                    name="response"
                    value={formData.response}
                    onChange={handleInputChange}
                    placeholder="例如：啟動備用供應商清單，或調整專案範疇"
                    rows="2"
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  ></textarea>
                </div>
              </div>

              {/* 第四行：負責人 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">負責部門</label>
                  <select
                    name="department"
                    value={formData.department}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    {Object.keys(DEPARTMENTS).map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">負責人</label>
                  <select
                    name="owner"
                    value={formData.owner}
                    onChange={handleInputChange}
                    className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    {!DEPARTMENTS[formData.department].includes(formData.owner) && formData.owner && (
                       <option value={formData.owner}>{formData.owner} (匯入資料)</option>
                    )}
                    {DEPARTMENTS[formData.department].map(person => (
                      <option key={person} value={person}>{person}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="p-6 border-t bg-gray-50 flex justify-end gap-3 rounded-b-xl">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm flex items-center gap-2 transition-colors"
              >
                <Save size={18} /> 儲存風險
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 刪除確認 Modal (新增) */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm print:hidden">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6 transform transition-all scale-100">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mb-4">
                <Trash2 className="text-red-600" size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">確認刪除</h3>
              <p className="text-sm text-gray-500 mb-6">
                您確定要刪除此風險項目嗎？<br />此動作無法復原。
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors font-medium"
                >
                  取消
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors font-medium shadow-sm"
                >
                  確認刪除
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media print {
          @page { size: landscape; margin: 10mm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print\\:hidden { display: none !important; }
          .print\\:bg-gray-100 { background-color: #f3f4f6 !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:border-0 { border: none !important; }
          .print\\:break-inside-avoid { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}