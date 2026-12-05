// 'use client'
// import { useState } from 'react'
// import { DataImporter } from '@/lib/importers'
// import { createBrowserClient } from '@supabase/ssr'

// export function DataUpload({ corpId }: { corpId: string }) {
//   const [uploading, setUploading] = useState(false)
//   const [logs, setLogs] = useState<string[]>([])

//   const addLog = (msg: string) => setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev])

//   const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
//     const files = e.target.files
//     if (!files || files.length === 0) return

//     try {
//       setUploading(true)
//       addLog(`========== 合計 ${files.length} 件のファイル処理を開始 ==========`)

//       const supabase = createBrowserClient(
//         process.env.NEXT_PUBLIC_SUPABASE_URL!,
//         process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
//       );

//       // --- 🔍 認証セッションの強制チェック ---
//       const { data: { session }, error: sessionError } = await supabase.auth.getSession();
//       if (sessionError || !session) {
//         throw new Error("認証セッションが無効です。一度ログアウトし、再ログインしてください。");
//       }
//       const { data: profile } = await supabase
//         .from('profiles')
//         .select('corporation_id')
//         .eq('id', session.user.id)
//         .single();
      
//       addLog(`[認証確認] 通信中のユーザーID: ${session.user.id.substring(0, 8)}...`);
//       addLog(`[認証確認] 通信中の法人ID: ${profile?.corporation_id || '無し'}`);
//       // ----------------------------------------

//       // 💡 取得した全ファイルを順番に処理するループ
//       for (let i = 0; i < files.length; i++) {
//         const file = files[i]
//         addLog(`\n⏳ [${i + 1}/${files.length}] ${file.name} を処理中...`)

//         try {
//           // 1. ファイル名を正規化してパターンとIDを抽出
//           const fileName = file.name.normalize('NFC');
//           const nameParts = fileName.split("_");
//           let clinicId = "";
//           let filePattern = "";

//           if (fileName.includes("月ごとのStats")) {
//             clinicId = nameParts[0];
//             filePattern = "stats";
//           } else if (fileName.includes("医院状況")) {
//             clinicId = nameParts[0];
//             filePattern = "status";
//           } else if (fileName.includes("日別状況")) {
//             clinicId = nameParts[0].length === 4 && !isNaN(Number(nameParts[0])) ? nameParts[1] : nameParts[0];
//             filePattern = "stage";
//           } else {
//             throw new Error('未対応のファイル名です。「月ごとのStats」「医院状況」「日別状況」のいずれかが含まれている必要があります。');
//           }
          
//           addLog(`  -> 判定: パターン [${filePattern}] / 抽出クリニックID: [${clinicId}]`);
          
//           const { data: clinicData, error: clinicError } = await supabase
//             .from('clinics')
//             .select('name, corporation_id')
//             .eq('id', clinicId)
//             .single();

//           if (clinicError || !clinicData) {
//              throw new Error(`ID: ${clinicId} に合致する情報が「clinics」テーブルに見つかりません。`);
//           }

//           const clinicName = clinicData.name;
//           const targetCorpId = clinicData.corporation_id;
          
//           // セキュリティチェック
//           if (profile?.corporation_id !== targetCorpId) {
//             throw new Error(`権限エラー: このデータの法人(${targetCorpId})は、現在の通信アカウント(${profile?.corporation_id})と一致しません。`);
//           }

//           // 3. CSVを二次元配列としてパース
//           const rawData = await DataImporter.parseCSVAsArray(file)
//           if (rawData.length === 0) throw new Error('CSVファイルが空か、正しく読み込めませんでした。')
          
//           // 4. データ変換処理の実行 (💡 修正: clinicId を引数として追加)
//           let transformed: any[] = [];
//           if (filePattern === 'stats') {
//             transformed = DataImporter.transformStats(rawData, clinicName, targetCorpId, clinicId);
//           } else if (filePattern === 'status') {
//             transformed = DataImporter.transformStatus(rawData, clinicName, targetCorpId, clinicId);
//           } else if (filePattern === 'stage') {
//             transformed = DataImporter.transformStage(rawData, clinicName, targetCorpId, clinicId);
//           }

//           addLog(`  -> 変換完了: ${transformed.length} 件のレコードを作成。保存を開始します...`)

//           // 5. DBへ一括保存（Upsertを利用して上書き保存）
//           const chunkSize = 100;
//           for (let j = 0; j < transformed.length; j += chunkSize) {
//             const chunk = transformed.slice(j, j + chunkSize);
//             const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
//               onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
//             });
            
//             if (insertError) {
//                 throw new Error(`保存エラー: ${insertError.message}`);
//             }
//           }
          
//           addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`)

//         } catch (fileErr: any) {
//           console.error(fileErr)
//           // エラーが起きても、次のファイルの処理へ進む
//           addLog(`❌ [${i + 1}/${files.length}] エラー (${file.name}): ${fileErr.message}`)
//         }
//       }

//       addLog(`========== すべての処理が終了しました ==========`)
//       alert('すべてのファイルの処理が完了しました。ログを確認してください。')

//     } catch (err: any) {
//       console.error(err)
//       addLog(`❌ 致命的なエラー: ${err.message}`)
//       alert(`エラーが発生しました。ログを確認してください。`)
//     } finally {
//       setUploading(false)
//       e.target.value = ''
//     }
//   }

//   return (
//     <div className="space-y-6">
//       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//         <UploadCard 
//           title="CSVファイルを一括アップロード" 
//           desc="複数のCSVファイルを選択して、一度にアップロードできます。" 
//           icon="📂" 
//           onChange={handleFileUpload}
//           disabled={uploading}
//         />
//         <div className="bg-blue-50 p-8 rounded-3xl border border-blue-100 flex items-center gap-4 shadow-sm">
//           <div className="text-3xl">💡</div>
//           <div className="text-xs text-blue-700 leading-relaxed">
//             <p className="font-bold mb-1">複数ファイルの一括アップロード機能:</p>
//             <ul className="list-disc list-inside space-y-1">
//               <li>PC上で複数のファイルを選択（ShiftキーやCtrlキーを使用）するか、ドラッグ＆ドロップで一気に処理できます。</li>
//               <li>「月ごとのStats」「医院状況」「ステージ日別状況」が混ざっていても自動で判別します。</li>
//               <li>途中で1つのファイルがエラーになっても、他のファイルはそのまま処理が続行されます。</li>
//             </ul>
//           </div>
//         </div>
//       </div>

//       <div className="bg-slate-900 rounded-2xl p-6 font-mono text-xs text-blue-400 h-64 overflow-y-auto shadow-inner">
//         <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
//           <span className="text-slate-500 uppercase font-black">Process Logs</span>
//           {uploading && <span className="animate-pulse text-yellow-500">Processing...</span>}
//         </div>
//         {logs.length === 0 && <div className="text-slate-600 italic">待機中... CSVファイルを選択してください。複数選択可能です。</div>}
//         {logs.map((log, i) => <div key={i} className="mb-1 leading-relaxed whitespace-pre-wrap">{log}</div>)}
//       </div>
//     </div>
//   )
// }

// function UploadCard({ title, desc, icon, onChange, disabled }: any) {
//   return (
//     <div className="bg-white p-8 rounded-3xl border text-center space-y-4 shadow-sm">
//       <div className="text-5xl">{icon}</div>
//       <h3 className="font-black text-slate-800 uppercase tracking-tight">{title}</h3>
//       <p className="text-xs text-slate-400 font-medium h-10">{desc}</p>
//       <label className={`block cursor-pointer bg-slate-900 text-white py-3 rounded-xl text-xs font-black hover:bg-slate-800 transition-all ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
//         ファイルを選択
//         <input type="file" accept=".csv" multiple className="hidden" onChange={onChange} disabled={disabled} />
//       </label>
//     </div>
//   )
// }

'use client'
import { useState, useMemo } from 'react'
import {
  DataImporter,
  sniffFileFormat,
  SNIFFED_FORMAT_LABEL,
  extractYearMonth,
  distinctYearMonths,
  formatYearMonth,
} from '@/lib/importers'
import { createBrowserClient } from '@supabase/ssr'

// Excelブック(.xlsx/.xls)でも取り込めるパターン。これ以外はCSV専用。
const EXCEL_ALLOWED_PATTERNS = ['staff_utilization', 'stats', 'status', 'stage']

export function DataUpload({ corpId }: { corpId: string }) {
  const [uploading, setUploading] = useState(false)
  const [logs, setLogs] = useState<string[]>([])

  // 💡 コンポーネントのトップレベルで supabase クライアントを初期化し、使い回す
  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])

  const addLog = (msg: string) => setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev])

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    try {
      setUploading(true)
      addLog(`========== 合計 ${files.length} 件のファイル処理を開始 ==========`)

      // --- 🔍 認証セッションの強制チェック ---
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        throw new Error("認証セッションが無効です。一度ログアウトし、再ログインしてください。");
      }
      
      addLog(`[デバッグ] セッションユーザーID: ${session.user.id}`);
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('corporation_id')
        .eq('id', session.user.id)
        .single();
      
      if (profileError) {
         addLog(`[警告] Profile取得エラー: ${profileError.message}`);
      }
      
      addLog(`[認証確認] 通信中のユーザーID: ${session.user.id.substring(0, 8)}...`);
      addLog(`[認証確認] 通信中の法人ID: ${profile?.corporation_id || '無し'} (Props corpId: ${corpId})`);
      // ----------------------------------------

      const failedFiles: string[] = []

      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        addLog(`\n⏳ [${i + 1}/${files.length}] ${file.name} を処理中...`)

        try {
          const fileName = file.name.normalize('NFC');
          const fileBaseName = fileName.replace(/\.[^.]+$/, '').trim();
          const sheetImportMatch = fileBaseName.match(/^([^_]+)_(メンテナンス|離脱|新患)(?:\s*\(\d+\))?$/);
          const nameParts = fileName.split("_");
          let clinicId = "";
          let filePattern = "";
          let sheetCorpId = "";

          // 年プレフィックス (2025_, 2026_ 等) を除去してから先頭の数字列を clinicId として取得
          const rawPart = nameParts[0].length === 4 && !isNaN(Number(nameParts[0])) ? nameParts[1] : nameParts[0];
          clinicId = rawPart.match(/^\d+/)?.[0] ?? rawPart;

          if (sheetImportMatch) {
            sheetCorpId = sheetImportMatch[1];
            const sheetKind = sheetImportMatch[2];
            filePattern = sheetKind === 'メンテナンス' ? 'sheet_maintenance'
                        : sheetKind === '離脱' ? 'sheet_churn'
                        : 'sheet_new_patient';
            clinicId = "(CSV内の医院IDより取得)";
          } else if (fileName.includes("稼働率")) {
            filePattern = "staff_utilization";
            clinicId = "(ファイル内のclinic_idより取得)";
          } else if (fileName.includes("ドクター別集計")) {
            filePattern = "dr_revenue";
          } else if (fileName.includes("月ごとのStats")) {
            filePattern = "stats";
          } else if (fileName.includes("医院状況")) {
            filePattern = "status";
          } else if (fileName.includes("日別状況")) {
            filePattern = "stage";
          } else if (fileName.includes("患者リスト") || fileName.includes("患者一覧")) {
            filePattern = "patient_list";
          } else if (fileName.includes("全Ｄｒ日別")) {
            filePattern = "sales_clinic";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("月計表") && fileName.includes("総括")) {
            filePattern = "sales_staff";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("日計表") && fileName.includes("患者")) {
            filePattern = "sales_staff_daily";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("新心会") && fileName.includes("レセプト数")) {
            filePattern = "shinsinkai_recept";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("新心会") && fileName.includes("保険売上")) {
            filePattern = "shinsinkai_insurance";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("新心会") && fileName.includes("自費売上")) {
            filePattern = "shinsinkai_private";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("新心会") && fileName.includes("合計売上")) {
            filePattern = "shinsinkai_total_sales";
            clinicId = "(CSVより取得)";
          } else if (fileName.includes("新心会") && fileName.includes("自費率")) {
            filePattern = "shinsinkai_private_rate";
            clinicId = "(CSVより取得)";
          } else {
            throw new Error('未対応のファイル名です。「法人ID_メンテナンス」「法人ID_離脱」「法人ID_新患」「月ごとのStats」「稼働率」「ドクター別集計」「医院状況」「日別状況」「患者リスト」「全Ｄｒ日別」「月計表（総括）」「日計表（患者…）」「新心会 - レセプト数/保険売上/自費売上/合計売上/自費率」のいずれかが含まれている必要があります。');
          }

          addLog(`  -> 判定: パターン [${filePattern}] / 抽出クリニックID: [${clinicId}]`);

          // ── 入口チェック: ファイル形式 (2026-12-06) ──────────────────────
          // 拡張子と先頭バイトの両方を見て、CSVでないファイル（Excelブック等）を
          // 変換前に弾く。Excelで開いて保存し直したファイルが上がってくるため。
          const excelAllowed = EXCEL_ALLOWED_PATTERNS.includes(filePattern);
          const ext = fileName.match(/\.([^.]+)$/)?.[1]?.toLowerCase() ?? '';
          const extLabel = ext ? `.${ext}` : '拡張子なし';
          const csvHowTo = 'Excelで開いている場合は「ファイル > 名前を付けて保存」でCSV形式を選び、保存し直したファイルをアップロードしてください。';

          if (!ext) {
            throw new Error('ファイルの拡張子がありません。CSVファイル（.csv）をアップロードしてください。');
          }
          if (excelAllowed) {
            if (!['csv', 'xlsx', 'xls'].includes(ext)) {
              throw new Error(`対応していないファイル形式です（${extLabel}）。このファイルはCSV（.csv）またはExcel（.xlsx / .xls）のみ取り込めます。`);
            }
          } else if (ext !== 'csv') {
            throw new Error(`対応していないファイル形式です（${extLabel}）。このファイル（パターン: ${filePattern}）はCSV（.csv）のみ取り込めます。${csvHowTo}`);
          }

          const sniffed = await sniffFileFormat(file);
          if (sniffed) {
            const sniffedLabel = SNIFFED_FORMAT_LABEL[sniffed];
            if (sniffed === 'pdf') {
              throw new Error(`中身がCSVではありません。このファイルの実体は${sniffedLabel}です。`);
            }
            if (!excelAllowed) {
              throw new Error(`中身がCSVではありません。拡張子は${extLabel}ですが、このファイルの実体は${sniffedLabel}です。${csvHowTo}`);
            }
            if (ext === 'csv') {
              // Excel可のパターンでも、パーサーは拡張子で切り替えるため中身との不一致は弾く
              throw new Error(`拡張子（${extLabel}）と中身が一致しません。実体は${sniffedLabel}です。拡張子を .xlsx に直すか、CSV形式で保存し直してください。`);
            }
          } else if (ext === 'xlsx' || ext === 'xls') {
            throw new Error(`拡張子（${extLabel}）と中身が一致しません。Excelブックではなくテキスト（CSVなど）のようです。拡張子を .csv に直すか、Excelで開いて .xlsx 形式で保存し直してください。`);
          }

          // ── Google Sheets由来CSV: メンテナンス / 離脱 / 新患 ─────────────────────
          if (filePattern === 'sheet_maintenance' || filePattern === 'sheet_churn' || filePattern === 'sheet_new_patient') {
            if (!sheetCorpId) {
              throw new Error('ファイル名から法人IDを取得できませんでした。例: FWLRNER6_メンテナンス.csv');
            }
            if (profile?.corporation_id !== sheetCorpId) {
              throw new Error(`権限エラー: ファイル名の法人ID(${sheetCorpId})は、現在の通信アカウント(${profile?.corporation_id})と一致しません。`);
            }

            const rawData = await DataImporter.parseCSVAsArray(file);
            if (rawData.length < 2) throw new Error('CSVファイルが空か、正しく読み込めませんでした。');

            const { data: clinicRows, error: clinicRowsError } = await supabase
              .from('clinics')
              .select('id, name')
              .eq('corporation_id', sheetCorpId);

            if (clinicRowsError) {
              addLog(`[DBエラー詳細] Clinics取得失敗: ${clinicRowsError.message} (Code: ${clinicRowsError.code})`);
              throw new Error(`法人ID ${sheetCorpId} のクリニック一覧を取得できませんでした。`);
            }

            const clinicIdToName = new Map<string, string>(
              (clinicRows ?? []).map(c => [String(c.id), c.name])
            );

            const transformed = filePattern === 'sheet_maintenance'
              ? DataImporter.transformSheetMaintenance(rawData, sheetCorpId, clinicIdToName)
              : filePattern === 'sheet_churn'
              ? DataImporter.transformSheetChurn(rawData, sheetCorpId, clinicIdToName)
              : DataImporter.transformSheetNewPatient(rawData, sheetCorpId, clinicIdToName);

            if (transformed.length === 0) {
              throw new Error('取込対象の行が0件でした。保存を中止します。医院ID列・項目名・月次ヘッダー（年月）の並びをご確認ください。');
            }

            addLog(`  -> 変換完了: ${transformed.length} 件のレコードを作成。保存を開始します...`);

            const chunkSize = 100;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
                onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
              });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);

          // ── FWLRNER6専用: 月計表ファイル処理 ──────────────────────────────
          } else if (filePattern === 'sales_clinic' || filePattern === 'sales_staff' || filePattern === 'sales_staff_daily') {
            if (profile?.corporation_id !== 'FWLRNER6') {
              throw new Error('このファイル形式（月計表/日計表）は対応していない法人アカウントです。');
            }

            const rawData = await DataImporter.parseCSVAsArraySJIS(
              file,
              (enc) => addLog(`  -> 文字コード判定: ${enc}`)
            );
            if (rawData.length < 2) throw new Error('CSVファイルが空か、正しく読み込めませんでした。');

            // 診療所名 から短いクリニック名を抽出（例: "医療法人　藤美会　新美歯科" → "新美歯科"）
            const headerRow = rawData[0] ?? [];
            const clinicNameColIdx = headerRow.findIndex(h => h?.trim() === '診療所名');
            if (clinicNameColIdx === -1) {
              throw new Error(`CSVのヘッダーに「診療所名」列が見つかりません。レセコンから出力した原本（Shift_JIS）をそのままアップロードしてください。読み取れたヘッダー: ${headerRow.slice(0, 8).join(', ')}`);
            }
            const clinicFullName = rawData[1]?.[clinicNameColIdx]?.trim() ?? '';
            const extractedClinicName = clinicFullName.split(/[\s　]+/).filter(Boolean).at(-1) ?? clinicFullName;

            const { data: salesClinicData, error: salesClinicError } = await supabase
              .from('clinics')
              .select('id, name, corporation_id')
              .eq('corporation_id', profile.corporation_id)
              .eq('name', extractedClinicName)
              .single();

            if (salesClinicError) {
              addLog(`[DBエラー詳細] Clinics取得失敗: ${salesClinicError.message} (Code: ${salesClinicError.code})`);
              throw new Error(`クリニック名 "${extractedClinicName}" に合致する情報が「clinics」テーブルに見つかりません。`);
            }

            const salesClinicName = salesClinicData.name;
            const salesClinicId   = String(salesClinicData.id);
            const salesCorpId     = salesClinicData.corporation_id;

            const transformed = filePattern === 'sales_clinic'
              ? DataImporter.transformSalesClinic(rawData, salesClinicName, salesCorpId, salesClinicId)
              : filePattern === 'sales_staff'
              ? DataImporter.transformSalesStaff(rawData, salesClinicName, salesCorpId, salesClinicId)
              : DataImporter.transformFujimikaiStaffDaily(rawData, salesClinicName, salesCorpId, salesClinicId);

            if (transformed.length === 0) {
              throw new Error('取込対象の行が0件でした。保存を中止します。ヘッダーに「対象日付」があるか、日付がYYYY/MM/DD形式（ゼロ埋め）かをご確認ください。');
            }

            // ── 入口チェック: 年月の整合性 (2026-12-06) ────────────────────
            // 月計表/日計表は単月ファイル。ファイル名の年月（例: "R8.7月"）と
            // CSV内の「条件」列（例: "令和 8年 8月 1日〜31日分"）が、実データの
            // 日付の年月と食い違っていたら、別月のファイルを上げた可能性が高いので弾く。
            // 実例: ファイル名 R8.7月 / 中身は2026/08/01〜08/31（名前だけ7月だった）
            const dataMonths = distinctYearMonths(transformed);
            const conditionIdx = headerRow.findIndex(h => h?.trim() === '条件');
            const conditionText = conditionIdx >= 0 ? (rawData[1]?.[conditionIdx]?.trim() ?? '') : '';
            const ymFromFileName = extractYearMonth(fileBaseName);
            const ymFromCondition = conditionText ? extractYearMonth(conditionText) : null;
            const dataMonthsLabel = dataMonths.map(formatYearMonth).join('・');
            const matchesData = (ym: { year: number; month: number }) =>
              dataMonths.some(d => d.year === ym.year && d.month === ym.month);

            const ymMismatches: string[] = [];
            if (ymFromFileName && !matchesData(ymFromFileName)) {
              ymMismatches.push(`ファイル名: ${formatYearMonth(ymFromFileName)}`);
            }
            if (ymFromCondition && !matchesData(ymFromCondition)) {
              ymMismatches.push(`CSV内のタイトル(条件列「${conditionText}」): ${formatYearMonth(ymFromCondition)}`);
            }
            if (ymMismatches.length > 0) {
              throw new Error(
                `年月が一致しません。${ymMismatches.join(' / ')} に対して、データの日付は ${dataMonthsLabel} です。` +
                `別の月のファイルがアップロードされている可能性があります。正しい月のファイルをご確認ください` +
                `（ファイル名が誤っているだけの場合は、ファイル名を中身の年月に合わせてから再アップロードしてください）。`
              );
            }
            if (!ymFromFileName) {
              addLog(`  -> [注意] ファイル名から年月を判定できませんでした（年月の照合はスキップ / データ: ${dataMonthsLabel}）`);
            }
            if (dataMonths.length > 1) {
              addLog(`  -> [注意] 1つのファイルに複数月のデータが含まれています: ${dataMonthsLabel}`);
            }

            // 取り込まれる年月を明示（別の月のファイルを誤って上げた場合に気付けるようにする）
            const salesMonthCount = new Map<string, number>();
            for (const r of transformed) {
              const key = `${r.year}/${String(r.month).padStart(2, '0')}`;
              salesMonthCount.set(key, (salesMonthCount.get(key) ?? 0) + 1);
            }
            const salesMonthSummary = [...salesMonthCount.entries()]
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([ym, cnt]) => `${ym}: ${cnt}件`)
              .join(' / ');
            addLog(`  -> 対象年月: ${salesMonthSummary}`);

            addLog(`  -> 変換完了: ${transformed.length} 件のレコードを作成。保存を開始します...`);

            const chunkSize = 100;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
                onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
              });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);

          // ── 患者リスト CSV 処理（個人情報保護のためサーバAPI経由でハッシュ化＋DELETE/INSERT）─
          } else if (filePattern === 'patient_list') {
            // 権限チェックはサーバ側で実施
            const formData = new FormData();
            formData.append('file', file);
            formData.append('clinicId', clinicId);

            addLog(`  -> 患者リスト: サーバAPIへ送信中（ハッシュ化＋DELETE/INSERT）...`);

            const apiRes = await fetch('/api/patient-list', {
              method: 'POST',
              body: formData,
            });
            const apiJson = await apiRes.json().catch(() => ({} as { error?: string; inserted?: number }));
            if (!apiRes.ok) {
              throw new Error(`サーバAPIエラー: ${apiJson?.error ?? apiRes.statusText}`);
            }
            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name}（${apiJson.inserted}件のスナップショットを保存）`);

          // ── TN32FBH8専用: 新心会 売上CSV処理 ──────────────────────────────
          } else if (filePattern === 'shinsinkai_recept' || filePattern === 'shinsinkai_insurance' || filePattern === 'shinsinkai_private' || filePattern === 'shinsinkai_total_sales' || filePattern === 'shinsinkai_private_rate') {
            if (profile?.corporation_id !== 'TN32FBH8') {
              throw new Error('このファイル形式（新心会売上CSV）は対応していない法人アカウントです。');
            }

            const kpiType = filePattern === 'shinsinkai_recept' ? 'recept'
                          : filePattern === 'shinsinkai_insurance' ? 'insurance'
                          : filePattern === 'shinsinkai_private' ? 'private'
                          : filePattern === 'shinsinkai_total_sales' ? 'total_sales'
                          : 'private_rate';

            const rawData = await DataImporter.parseCSVAsArray(file);
            if (rawData.length < 2) throw new Error('CSVファイルが空か、正しく読み込めませんでした。');

            const transformed = DataImporter.transformShinshinkai(rawData, 'TN32FBH8', kpiType);
            if (transformed.length === 0) {
              throw new Error('取込対象の行が0件でした。保存を中止します。ヘッダーや列の並びをご確認ください。');
            }
            addLog(`  -> 変換完了: ${transformed.length} 件のレコードを作成。保存を開始します...`);

            const chunkSize = 100;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
                onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
              });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);

          // ── 稼働率(スタッフ): Excel を日次のまま staff_daily_utilization へ ────
          } else if (filePattern === 'staff_utilization') {
            if (!profile?.corporation_id) {
              throw new Error('法人IDを取得できませんでした。再ログインしてください。');
            }

            const isExcel = /\.xlsx?$/i.test(fileName);
            const rawData = isExcel
              ? await DataImporter.parseXlsxAsArray(file)
              : await DataImporter.parseCSVAsArray(file);
            if (rawData.length < 2) throw new Error('ファイルが空か、正しく読み込めませんでした。');

            const transformed = DataImporter.transformStaffUtilization(rawData, profile.corporation_id);
            if (transformed.length === 0) {
              throw new Error('取込対象の行がありませんでした。列の並び（B列=clinic_id, D列=営業日, F列=スタッフ名）をご確認ください。');
            }

            // ファイル内の clinic_id が自法人のものか検証する
            const fileClinicIds = [...new Set(transformed.map(r => String(r.clinic_id)))];
            const { data: ownClinics, error: ownClinicsError } = await supabase
              .from('clinics')
              .select('id')
              .eq('corporation_id', profile.corporation_id);
            if (ownClinicsError) {
              throw new Error(`クリニック一覧を取得できませんでした: ${ownClinicsError.message}`);
            }
            const ownIds = new Set((ownClinics ?? []).map(c => String(c.id)));
            const foreign = fileClinicIds.filter(id => !ownIds.has(id));
            if (foreign.length > 0) {
              throw new Error(`権限エラー: ファイル内の医院ID(${foreign.join(', ')})は現在の法人(${profile.corporation_id})に属していません。`);
            }

            addLog(`  -> 変換完了: ${transformed.length} 件（医院ID: ${fileClinicIds.join(', ')}）。保存を開始します...`);

            const chunkSize = 500;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase
                .from('staff_daily_utilization')
                .upsert(chunk, { onConflict: 'corporation_id, clinic_id, staff_name, business_date' });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);

          // ── ドクター別集計(築明会): 個人別/クリニック全体の売上 → flexible_kpis ──
          } else if (filePattern === 'dr_revenue') {
            // 期間(YYYYMM)をファイル名から抽出
            const periodMatch = fileBaseName.match(/(20\d{2})(0[1-9]|1[0-2])/);
            if (!periodMatch) {
              throw new Error('ファイル名から年月(YYYYMM)を取得できませんでした。例: 928_ドクター別集計_202606.csv');
            }
            const drYear = Number(periodMatch[1]);
            const drMonth = Number(periodMatch[2]);

            // clinicId(ファイル名先頭) からクリニックを特定
            const { data: clinicData, error: clinicError } = await supabase
              .from('clinics')
              .select('name, corporation_id')
              .eq('id', clinicId)
              .single();
            if (clinicError || !clinicData) {
              throw new Error(`ID: ${clinicId} に合致するクリニックが見つかりません。ファイル名先頭にクリニックIDが必要です（例: 928_ドクター別集計_202606.csv）。`);
            }
            if (profile?.corporation_id !== clinicData.corporation_id) {
              throw new Error(`権限エラー: このデータの法人(${clinicData.corporation_id})は、現在の通信アカウント(${profile?.corporation_id})と一致しません。`);
            }

            // ドクター別集計は原則 Shift_JIS（文字コードは自動判定）
            const rawData = await DataImporter.parseCSVAsArraySJIS(
              file,
              (enc) => addLog(`  -> 文字コード判定: ${enc}`)
            );
            if (rawData.length < 2) throw new Error('CSVが空か、正しく読み込めませんでした。');

            const transformed = DataImporter.transformDrRevenue(
              rawData, clinicData.name, clinicData.corporation_id, clinicId, drYear, drMonth
            );
            if (transformed.length === 0) {
              throw new Error('取込対象の行がありませんでした。ヘッダーや列の並びをご確認ください。');
            }

            addLog(`  -> 変換完了: ${transformed.length} 件（${clinicData.name} / ${drYear}年${drMonth}月）。保存を開始します...`);

            const chunkSize = 100;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
                onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
              });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);

          // ── 通常ファイル処理 ────────────────────────────────────────────────
          } else {
            const { data: clinicData, error: clinicError } = await supabase
              .from('clinics')
              .select('name, corporation_id')
              .eq('id', clinicId)
              .single();

            if (clinicError) {
               addLog(`[DBエラー詳細] Clinics取得失敗: ${clinicError.message} (Code: ${clinicError.code})`);
               throw new Error(`ID: ${clinicId} に合致する情報が「clinics」テーブルに見つかりません。`);
            }
            if (!clinicData) {
               throw new Error(`ID: ${clinicId} のデータが空で返されました（RLSでブロックされている可能性があります）。`);
            }

            const clinicName = clinicData.name;
            const targetCorpId = clinicData.corporation_id;

            if (profile?.corporation_id !== targetCorpId) {
              throw new Error(`権限エラー: このデータの法人(${targetCorpId})は、現在の通信アカウント(${profile?.corporation_id})と一致しません。`);
            }

            const rawData = /\.xlsx?$/i.test(fileName)
              ? await DataImporter.parseXlsxAsArray(file)
              : await DataImporter.parseCSVAsArray(file);
            if (rawData.length === 0) throw new Error('ファイルが空か、正しく読み込めませんでした。');

            let transformed: any[] = [];
            if (filePattern === 'stats') {
              transformed = DataImporter.transformStats(rawData, clinicName, targetCorpId, clinicId);
            } else if (filePattern === 'status') {
              transformed = DataImporter.transformStatus(rawData, clinicName, targetCorpId, clinicId);
            } else if (filePattern === 'stage') {
              transformed = DataImporter.transformStage(rawData, clinicName, targetCorpId, clinicId);
            }

            if (transformed.length === 0) {
              throw new Error('取込対象の行が0件でした。保存を中止します。ヘッダーや列の並びをご確認ください。');
            }

            addLog(`  -> 変換完了: ${transformed.length} 件のレコードを作成。保存を開始します...`);

            const chunkSize = 100;
            for (let j = 0; j < transformed.length; j += chunkSize) {
              const chunk = transformed.slice(j, j + chunkSize);
              const { error: insertError } = await supabase.from('flexible_kpis').upsert(chunk, {
                onConflict: 'corporation_id, clinic_name, staff_name, year, month, date, segment, kpi_name, is_target, treatment_type, staff_role'
              });
              if (insertError) {
                addLog(`[DBエラー詳細] Upsert失敗: ${insertError.message} (Code: ${insertError.code})`);
                throw new Error(`保存エラー: ${insertError.message}`);
              }
            }

            addLog(`✅ [${i + 1}/${files.length}] 成功: ${file.name} を保存しました！`);
          }

        } catch (fileErr: any) {
          console.error(fileErr)
          failedFiles.push(file.name)
          addLog(`❌ [${i + 1}/${files.length}] エラー (${file.name}): ${fileErr.message}`)
        }
      }

      const okCount = files.length - failedFiles.length
      addLog(`========== すべての処理が終了しました（成功 ${okCount} 件 / 失敗 ${failedFiles.length} 件） ==========`)
      if (failedFiles.length > 0) {
        alert(`${files.length} 件中 ${failedFiles.length} 件が取り込めませんでした:\n${failedFiles.join('\n')}\n\n詳細はログを確認してください。`)
      } else {
        alert(`すべてのファイル（${okCount} 件）の処理が完了しました。ログを確認してください。`)
      }

    } catch (err: any) {
      console.error(err)
      addLog(`❌ 致命的なエラー: ${err.message}`)
      alert(`エラーが発生しました。ログを確認してください。`)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <UploadCard 
          title="CSVファイルを一括アップロード" 
          desc="複数のCSVファイルを選択して、一度にアップロードできます。" 
          icon="📂" 
          onChange={handleFileUpload}
          disabled={uploading}
        />
        <div className="bg-blue-50 p-8 rounded-3xl border border-blue-100 flex items-center gap-4 shadow-sm">
          <div className="text-3xl">💡</div>
          <div className="text-xs text-blue-700 leading-relaxed">
            <p className="font-bold mb-1">複数ファイルの一括アップロード機能:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>PC上で複数のファイルを選択（ShiftキーやCtrlキーを使用）するか、ドラッグ＆ドロップで一気に処理できます。</li>
              <li>「法人ID_メンテナンス」「法人ID_離脱」「月ごとのStats」「医院状況」「ステージ日別状況」「患者リスト」が混ざっていても自動で判別します。</li>
              <li>「患者リスト」CSVはカルテ番号をサーバ側でハッシュ化し、ClinicIDごとに最新スナップショットのみ保持します（再アップで上書き）。</li>
              <li>途中で1つのファイルがエラーになっても、他のファイルはそのまま処理が続行されます。</li>
              <li>文字コード（UTF-8 / Shift_JIS）は自動判定します。Excelブック（.xlsx / .xls）を取り込めるのは「月ごとのStats」「医院状況」「日別状況」「稼働率」のみで、それ以外はCSV（.csv）専用です。</li>
              <li>「月計表」「日計表」は単月ファイルのため、ファイル名の年月（例: R8.8月）と中のデータの日付が食い違う場合はエラーにして取り込みを中止します。</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 rounded-2xl p-6 font-mono text-xs text-blue-400 h-64 overflow-y-auto shadow-inner">
        <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-2">
          <span className="text-slate-500 uppercase font-black">Process Logs</span>
          {uploading && <span className="animate-pulse text-yellow-500">Processing...</span>}
        </div>
        {logs.length === 0 && <div className="text-slate-600 italic">待機中... CSVファイルを選択してください。複数選択可能です。</div>}
        {logs.map((log, i) => <div key={i} className="mb-1 leading-relaxed whitespace-pre-wrap">{log}</div>)}
      </div>
    </div>
  )
}

function UploadCard({ title, desc, icon, onChange, disabled }: any) {
  return (
    <div className="bg-white p-8 rounded-3xl border text-center space-y-4 shadow-sm">
      <div className="text-5xl">{icon}</div>
      <h3 className="font-black text-slate-800 uppercase tracking-tight">{title}</h3>
      <p className="text-xs text-slate-400 font-medium h-10">{desc}</p>
      <label className={`block cursor-pointer bg-slate-900 text-white py-3 rounded-xl text-xs font-black hover:bg-slate-800 transition-all ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
        ファイルを選択
        <input type="file" accept=".csv,.xlsx,.xls" multiple className="hidden" onChange={onChange} disabled={disabled} />
      </label>
    </div>
  )
}
