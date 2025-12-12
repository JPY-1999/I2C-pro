import React, { useState, useRef, useEffect } from 'react';
import { Upload, Play, RefreshCw, Code, Image as ImageIcon, CheckCircle, AlertCircle, FileJson, Info, MousePointer, Eye, FileCode } from 'lucide-react';
import { AppStatus, LogMessage, AnalysisResult, ComponentNode } from './types';
import * as GeminiService from './services/geminiService';
import ComponentTree from './components/ComponentTree';
import ImageAnnotator from './components/ImageAnnotator';
import DocsModal from './components/DocsModal';

const App: React.FC = () => {
  // State
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [currentSnapshot, setCurrentSnapshot] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [generatedCode, setGeneratedCode] = useState<string>("// 上传图片并分析以生成代码...");
  const [logs, setLogs] = useState<LogMessage[]>([]);
  
  // Tabs: 'annotation' is the new structural editing view
  const [activeTab, setActiveTab] = useState<'annotation' | 'preview' | 'code'>('preview');
  const [isDocsOpen, setIsDocsOpen] = useState(false);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const snapshotInputRef = useRef<HTMLInputElement>(null);

  // Helper: Add Log
  const addLog = (message: string, type: LogMessage['type'] = 'info') => {
    setLogs(prev => [...prev, { id: Date.now().toString(), timestamp: new Date(), type, message }]);
  };

  // Helper: File to Base64
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'original' | 'snapshot') => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (target === 'original') {
        setOriginalImage(result);
        addLog("原始参考图片已上传", 'success');
        // Reset state on new upload
        setAnalysisResult(null);
        setGeneratedCode("// 准备分析...");
        setCurrentSnapshot(null);
        setActiveTab('preview'); // Reset tab
      } else {
        setCurrentSnapshot(result);
        addLog("当前状态截图已上传，准备对比", 'info');
      }
    };
    reader.readAsDataURL(file);
  };

  // Action: Analyze
  const handleAnalyze = async () => {
    if (!originalImage) return addLog("请先上传参考图片", 'warning');
    
    setStatus(AppStatus.ANALYZING);
    addLog("开始递归组件分割与边界识别...", 'info');
    
    try {
      // Clean base64 header for API
      const base64Data = originalImage.split(',')[1];
      const result = await GeminiService.analyzeImageStructure(base64Data);
      setAnalysisResult(result);
      addLog(`分析完成: 识别到根节点 '${result.root.name}'，请在中间面板微调结构`, 'success');
      setStatus(AppStatus.IDLE);
      // Auto switch to annotation view for user to verify/edit
      setActiveTab('annotation');
    } catch (e) {
      addLog(`分析失败: ${(e as Error).message}`, 'error');
      setStatus(AppStatus.ERROR);
    }
  };

  // Action: Generate
  const handleGenerate = async () => {
    if (!analysisResult || !originalImage) return addLog("生成代码前需要先进行分析", 'warning');
    
    setStatus(AppStatus.GENERATING);
    addLog("基于(可能已修改的)组件树生成代码中...", 'info');
    
    // Switch to preview to show loading/result
    setActiveTab('preview');

    try {
      const base64Data = originalImage.split(',')[1];
      // Pass the potentially modified analysisResult tree to the generator
      const code = await GeminiService.generateCodeFromTree(analysisResult, base64Data);
      setGeneratedCode(code);
      addLog("初始代码生成完成", 'success');
      setStatus(AppStatus.IDLE);
    } catch (e) {
      addLog(`生成失败: ${(e as Error).message}`, 'error');
      setStatus(AppStatus.ERROR);
    }
  };

  // Action: Refine
  const handleRefine = async () => {
    if (!originalImage || !currentSnapshot) return addLog("需要原始图片和当前截图才能进行优化", 'warning');
    
    setStatus(AppStatus.REFINING);
    addLog("正在视觉对比 (原始图 vs 当前实现)...", 'info');

    try {
      const originalBase64 = originalImage.split(',')[1];
      const currentBase64 = currentSnapshot.split(',')[1];
      
      const result = await GeminiService.refineCode(originalBase64, currentBase64, generatedCode);
      setGeneratedCode(result.code);
      addLog(`优化完成。诊断: ${result.critique.substring(0, 50)}...`, 'success');
      setStatus(AppStatus.IDLE);
    } catch (e) {
      addLog(`优化失败: ${(e as Error).message}`, 'error');
      setStatus(AppStatus.ERROR);
    }
  };

  // Update Tree State from Annotator
  const handleUpdateTree = (newRoot: ComponentNode) => {
    if (analysisResult) {
      setAnalysisResult({ ...analysisResult, root: newRoot });
    }
  };

  // Prepare Code for Preview
  const getPreviewSrcDoc = (code: string) => {
    if (!code) return "";
    
    // Aggressively strip imports and exports for babel-standalone
    let cleanCode = code.replace(/import\s+[\s\S]*?from\s+['"].*['"];?/g, '');
    cleanCode = cleanCode.replace(/export\s+default\s+function\s+/, 'function ');
    cleanCode = cleanCode.replace(/export\s+default\s+/, '');
    
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <script src="https://cdn.tailwindcss.com"></script>
          <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
          <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
          <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
          <!-- Use specific versions for stability -->
          <script src="https://unpkg.com/lucide@0.263.1"></script>
          <script src="https://unpkg.com/lucide-react@0.263.1"></script>
          <style>
            body { background-color: white; margin: 0; padding: 0; }
            #error-container { color: red; padding: 20px; font-family: monospace; white-space: pre-wrap; display: none; background: #fff0f0; border-bottom: 1px solid #ffcccc; }
          </style>
        </head>
        <body>
          <div id="error-container"></div>
          <div id="root"></div>
          <script type="text/babel">
            window.onerror = function(message, source, lineno, colno, error) {
              const el = document.getElementById('error-container');
              el.style.display = 'block';
              el.textContent = 'Runtime Error: ' + message;
            };

            try {
              const { useState, useEffect, useRef } = React;
              const { createRoot } = ReactDOM;
              
              // Safer icon loading
              const icons = window.lucideReact || {};
              if (Object.keys(icons).length === 0) {
                 console.warn("Lucide React icons not loaded correctly.");
              } else {
                 Object.keys(icons).forEach(key => {
                   window[key] = icons[key];
                 });
              }

              // The Generated Code Injected Here
              ${cleanCode}

              const root = createRoot(document.getElementById('root'));
              
              // Robust Component Finding
              let ComponentToRender = null;
              
              if (typeof App !== 'undefined') ComponentToRender = App;
              
              if (!ComponentToRender) {
                 const candidates = Object.values(window).filter(v => typeof v === 'function' && /^[A-Z]/.test(v.name));
                 if (candidates.length > 0) ComponentToRender = candidates[candidates.length - 1]; 
              }

              if (ComponentToRender) {
                root.render(<ComponentToRender />);
              } else {
                throw new Error("Could not find a React Component (e.g. function App) to render.");
              }

            } catch (err) {
              const el = document.getElementById('error-container');
              el.style.display = 'block';
              el.textContent = 'Setup Error: ' + err.message;
              console.error(err);
            }
          </script>
        </body>
      </html>
    `;
  };

  // Check API Key
  const [hasKey, setHasKey] = useState(false);
  useEffect(() => {
     if (process.env.API_KEY) {
        setHasKey(true);
        addLog("系统初始化完成。就绪。", 'info');
     } else {
        addLog("缺少 API Key，请配置环境变量。", 'error');
     }
     // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-screen w-full flex flex-col bg-gray-950 text-gray-100 font-sans">
      <DocsModal isOpen={isDocsOpen} onClose={() => setIsDocsOpen(false)} />
      
      {/* Header */}
      <header className="h-14 border-b border-gray-800 flex items-center justify-between px-6 bg-gray-900/50 backdrop-blur z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Code className="text-white" size={20} />
          </div>
          <h1 className="font-bold text-lg tracking-tight">DesignCoder <span className="text-blue-500 text-xs font-normal ml-2">原型系统</span></h1>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsDocsOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-xs text-gray-400 hover:text-white transition-colors"
          >
            <Info size={14} />
            实现方案说明
          </button>
          <div className="h-4 w-px bg-gray-700 mx-2"></div>
          {!hasKey ? (
            <span className="text-red-400 text-xs flex items-center gap-2">
              <AlertCircle size={14} /> 缺少 API Key
            </span>
          ) : (
             <span className="text-green-400 text-xs flex items-center gap-2">
              <CheckCircle size={14} /> 系统在线
            </span>
          )}
        </div>
      </header>

      {/* Main Content - Three Panes Layout */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Left Pane: Upload (Mini) & Tree (Maxi) */}
        <div className="w-80 border-r border-gray-800 flex flex-col bg-gray-900/30">
          
          {/* Top Section: Image Status / Upload Trigger */}
          <div className="p-4 border-b border-gray-800 shrink-0">
             <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">1. 参考设计</h2>
             <div 
                onClick={() => fileInputRef.current?.click()}
                className={`group relative rounded-lg border-2 border-dashed transition-all cursor-pointer overflow-hidden ${originalImage ? 'border-blue-500/50 h-32' : 'border-gray-700 hover:border-blue-500 h-24 flex items-center justify-center'}`}
             >
                {originalImage ? (
                  <>
                    <img src={originalImage} alt="Ref" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                       <span className="text-xs text-white bg-black/50 px-2 py-1 rounded flex items-center gap-1">
                          <Upload size={12} /> 更换图片
                       </span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-gray-500">
                     <Upload size={20} />
                     <span className="text-xs">上传参考 UI</span>
                  </div>
                )}
                <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'original')} />
             </div>

             {/* Analyze Button */}
             <button 
              onClick={handleAnalyze}
              disabled={status !== AppStatus.IDLE || !originalImage}
              className="mt-3 w-full bg-blue-600 hover:bg-blue-500 disabled:bg-gray-800 disabled:text-gray-500 text-white text-xs font-medium py-2 px-4 rounded flex items-center justify-center gap-2 transition-all"
            >
              {status === AppStatus.ANALYZING ? <RefreshCw className="animate-spin" size={14} /> : <FileJson size={14} />}
              {status === AppStatus.ANALYZING ? '分析结构中...' : '分析结构'}
            </button>
          </div>

          {/* Bottom Section: Component Tree */}
          <div className="flex-1 flex flex-col min-h-0 bg-gray-900/50">
             <div className="px-3 py-2 border-b border-gray-800 bg-gray-900 flex items-center gap-2">
                <FileJson size={12} className="text-gray-500"/>
                <span className="text-xs font-bold text-gray-400 uppercase">组件树</span>
             </div>
             <div className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-gray-800">
                {analysisResult ? (
                  <ComponentTree node={analysisResult.root} />
                ) : (
                  <div className="text-center py-10 px-4">
                     <div className="text-gray-700 text-xs mb-2">暂无数据</div>
                     <div className="text-gray-600 text-[10px]">上传图片并分析后，此处将显示组件层级结构。</div>
                  </div>
                )}
             </div>
          </div>
        </div>

        {/* Center Pane: The Workspace (Annotation | Preview | Code) */}
        <div className="flex-1 flex flex-col min-w-0 bg-gray-950 border-r border-gray-800">
           {/* Tabs Toolbar */}
           <div className="h-10 border-b border-gray-800 flex items-center justify-between px-2 bg-gray-900">
              <div className="flex gap-1 h-full pt-1">
                 <button 
                  onClick={() => setActiveTab('annotation')}
                  className={`px-3 flex items-center gap-2 text-xs font-medium rounded-t-lg transition-colors border-t border-x border-transparent ${activeTab === 'annotation' ? 'bg-gray-950 text-blue-400 border-gray-800 border-b-gray-950' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'}`}
                 >
                   <MousePointer size={14} /> 结构标注
                 </button>
                 <button 
                  onClick={() => setActiveTab('preview')}
                  className={`px-3 flex items-center gap-2 text-xs font-medium rounded-t-lg transition-colors border-t border-x border-transparent ${activeTab === 'preview' ? 'bg-gray-950 text-indigo-400 border-gray-800 border-b-gray-950' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'}`}
                 >
                   <Eye size={14} /> 实时预览
                 </button>
                 <button 
                  onClick={() => setActiveTab('code')}
                  className={`px-3 flex items-center gap-2 text-xs font-medium rounded-t-lg transition-colors border-t border-x border-transparent ${activeTab === 'code' ? 'bg-gray-950 text-yellow-400 border-gray-800 border-b-gray-950' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'}`}
                 >
                   <FileCode size={14} /> 代码
                 </button>
              </div>

              <div className="flex items-center gap-2 pr-2">
                {/* Generate Button is always accessible */}
                <button 
                  onClick={handleGenerate}
                  disabled={!analysisResult || status !== AppStatus.IDLE}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium py-1 px-3 rounded flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/20"
                >
                  <Play size={12} fill="currentColor" />
                  {generatedCode.length > 50 ? '重新生成' : '2. 生成代码'}
                </button>
              </div>
           </div>

           {/* Workspace Content */}
           <div className="flex-1 overflow-hidden relative bg-[#0d1117]">
              
              {/* VIEW: ANNOTATION */}
              <div className={`absolute inset-0 flex flex-col ${activeTab === 'annotation' ? 'z-10 visible' : 'z-0 invisible'}`}>
                {originalImage && analysisResult ? (
                   <ImageAnnotator 
                      imageSrc={originalImage} 
                      rootNode={analysisResult.root} 
                      onUpdateNode={handleUpdateTree}
                   />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-600">
                    <MousePointer size={48} className="mb-4 opacity-20" />
                    <p className="text-sm">请先上传图片并点击“分析结构”</p>
                  </div>
                )}
              </div>

              {/* VIEW: PREVIEW */}
              <div className={`absolute inset-0 bg-white ${activeTab === 'preview' ? 'z-10 visible' : 'z-0 invisible'}`}>
                 <iframe 
                    key={generatedCode.length} // Force re-mount on code length change
                    title="Preview"
                    className="w-full h-full"
                    sandbox="allow-scripts allow-modals"
                    srcDoc={getPreviewSrcDoc(generatedCode)}
                  />
                  {/* Loading Overlay */}
                  {status === AppStatus.GENERATING && (
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
                       <div className="bg-gray-900 border border-gray-700 p-6 rounded-xl flex flex-col items-center shadow-2xl">
                          <RefreshCw className="animate-spin text-indigo-500 mb-4" size={32} />
                          <h3 className="text-white font-medium">正在编写代码...</h3>
                          <p className="text-gray-400 text-xs mt-2">Gemini 3 Pro 正在实现您的设计</p>
                       </div>
                    </div>
                  )}
              </div>

              {/* VIEW: CODE */}
              <div className={`absolute inset-0 ${activeTab === 'code' ? 'z-10 visible' : 'z-0 invisible'}`}>
                <textarea 
                  value={generatedCode}
                  readOnly
                  className="w-full h-full bg-[#0d1117] text-gray-300 font-mono text-xs p-4 resize-none focus:outline-none leading-relaxed"
                />
              </div>

           </div>

           {/* Logs Footer */}
           <div className="h-28 border-t border-gray-800 bg-black/20 p-2 overflow-y-auto font-mono text-[10px]">
              {logs.slice().reverse().map(log => (
                <div key={log.id} className={`mb-1 ${
                  log.type === 'error' ? 'text-red-400' : 
                  log.type === 'success' ? 'text-emerald-400' : 
                  log.type === 'warning' ? 'text-amber-400' : 'text-gray-500'
                }`}>
                  <span className="opacity-40 w-16 inline-block">[{log.timestamp.toLocaleTimeString()}]</span> {log.message}
                </div>
              ))}
           </div>
        </div>

        {/* Right Pane: Self Correction */}
        <div className="w-64 border-l border-gray-800 bg-gray-900/30 flex flex-col">
          <div className="p-4 border-b border-gray-800">
             <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">3. 自纠正闭环</h2>
             
             {/* Snapshot Upload */}
             <div 
              onClick={() => snapshotInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-3 text-center cursor-pointer transition-all mb-4 ${currentSnapshot ? 'border-purple-500 bg-purple-500/10' : 'border-gray-700 hover:border-gray-500'}`}
            >
              {currentSnapshot ? (
                <div className="relative">
                   <img src={currentSnapshot} alt="Snapshot" className="h-20 w-full object-contain mx-auto rounded" />
                   <div className="absolute inset-0 flex items-center justify-center">
                     <span className="bg-black/60 text-white text-[10px] px-2 py-1 rounded">点击更换</span>
                   </div>
                </div>
              ) : (
                <div className="py-4 text-gray-500 flex flex-col items-center">
                  <ImageIcon size={16} className="mb-2" />
                  <span className="text-[10px]">上传当前预览截图</span>
                </div>
              )}
              <input type="file" ref={snapshotInputRef} className="hidden" accept="image/*" onChange={(e) => handleFileUpload(e, 'snapshot')} />
            </div>

            <button 
              onClick={handleRefine}
              disabled={status !== AppStatus.IDLE || !currentSnapshot}
              className="w-full bg-purple-600 hover:bg-purple-500 disabled:bg-gray-800 disabled:text-gray-500 text-white text-xs font-medium py-2 px-4 rounded flex items-center justify-center gap-2 transition-colors"
            >
              {status === AppStatus.REFINING ? (
                <RefreshCw className="animate-spin" size={14} />
              ) : (
                <CheckCircle size={14} />
              )}
              {status === AppStatus.REFINING ? '修复中...' : '对比并优化'}
            </button>
          </div>

          <div className="p-4 flex-1 overflow-y-auto">
            <h3 className="text-xs font-semibold text-gray-500 mb-3">工作流指南</h3>
            <ol className="text-[11px] text-gray-500 space-y-3 list-decimal pl-4 leading-relaxed">
               <li>
                 <span className="text-blue-400 font-medium">上传 & 分析</span>
                 <p className="mt-0.5">上传设计图，AI 将拆解组件结构。</p>
               </li>
               <li>
                 <span className="text-blue-400 font-medium">标注 & 微调</span>
                 <p className="mt-0.5">在中间面板的“结构标注”中，点击调整方框以修正 AI 的识别误差。</p>
               </li>
               <li>
                 <span className="text-indigo-400 font-medium">生成代码</span>
                 <p className="mt-0.5">生成 React 代码并自动预览。</p>
               </li>
               <li>
                 <span className="text-purple-400 font-medium">自纠正</span>
                 <p className="mt-0.5">截图预览区域并上传到此面板，让 AI 修复视觉差异。</p>
               </li>
            </ol>
          </div>
        </div>

      </div>
    </div>
  );
};

export default App;