import React from 'react';
import { X, BookOpen, Layers, GitCompare, Box } from 'lucide-react';

interface DocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DocsModal: React.FC<DocsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-gray-900 border border-gray-700 w-full max-w-4xl h-[90vh] rounded-xl flex flex-col shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-gray-800">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <BookOpen className="text-blue-500" />
            DesignCoder 实现方案
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-8 space-y-8 text-gray-300 leading-relaxed">
          
          <section>
            <h3 className="text-xl font-semibold text-blue-400 mb-4 flex items-center gap-2">
              <Layers size={20} />
              1. 核心理念：递归组件树
            </h3>
            <p className="mb-4">
              DesignCoder 的核心创新在于摒弃了扁平化的“以图生代码”模式，转而采用 
              <strong> 先解构再构建 (Deconstruct-then-Construct)</strong> 的方法。
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>分析阶段：</strong> 系统使用视觉模型 (Gemini 2.5 Flash) 将截图递归分割成 JSON 组件树 (根 {'->'} 布局 {'->'} 组件 {'->'} 原子元素)。</li>
              <li><strong>上下文注入：</strong> 树中的每个节点在编写任何代码之前，都会被标注视觉元数据（颜色、对齐方式、用途）。</li>
              <li><strong>生成阶段：</strong> LLM 接收这个 <em>结构化方案</em> (JSON 树) 以及原始图片，从而大幅减少幻觉和布局错误。</li>
            </ul>
          </section>

          <section>
            <h3 className="text-xl font-semibold text-purple-400 mb-4 flex items-center gap-2">
              <GitCompare size={20} />
              2. 自纠正闭环 (反馈机制)
            </h3>
            <p className="mb-4">
              一个稳健的 UI 生成器必须能识别自身的错误。“闭环”的工作流程如下：
            </p>
            <ol className="list-decimal pl-6 space-y-2">
              <li><strong>渲染：</strong> 生成的代码在沙盒环境中运行。</li>
              <li><strong>捕获：</strong> 截取 <em>实际</em> 渲染结果的屏幕截图（在本 Web 应用中通过上传模拟）。</li>
              <li><strong>对比：</strong> 视觉模型同时接收 <strong>原始参考图</strong> 和 <strong>渲染结果图</strong>。</li>
              <li><strong>批评与修复：</strong> 模型计算视觉差异并输出具体的代码修正方案，而不是从头重新生成。</li>
            </ol>
          </section>

          <section>
            <h3 className="text-xl font-semibold text-green-400 mb-4 flex items-center gap-2">
              <Box size={20} />
              3. VS Code 插件是一个好的选择吗？
            </h3>
            <div className="bg-gray-800/50 p-6 rounded-lg border border-gray-700">
              <h4 className="font-bold text-white mb-2">结论：是，但有挑战。</h4>
              
              <p className="mb-4">
                <strong>VS Code 插件的优点：</strong>
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-1">
                <li><strong>工作流集成：</strong> 开发者不需要离开编辑器。从 Web 应用复制粘贴代码是一种阻力。</li>
                <li><strong>直接文件访问：</strong> 插件可以直接读取/写入项目结构中的文件。</li>
              </ul>

              <p className="mb-4">
                <strong>缺点 / 挑战：</strong>
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-1">
                <li><strong>渲染环境限制：</strong> VS Code WebViews 功能受限。为了实现“自纠正”闭环，需要在插件内忠实地渲染 React 应用并截图，这技术上比较复杂（可能需要 Headless 浏览器或复杂的 WebView 通信）。</li>
                <li><strong>屏幕空间：</strong> 并排对比图片和组件树需要很大的宽度，VS Code 的侧边栏 (Sidebar) 空间不足。你需要使用全屏面板 (Editor Panel)。</li>
              </ul>

              <p>
                <strong>建议：</strong> 先从 <strong>独立的 Web/Electron 应用</strong>（如本原型）开始，完善"视觉 {'->'} 树 {'->'} 代码 {'->'} 差异对比"的闭环逻辑。一旦逻辑成熟，再将其移植到 VS Code，建议采用 <strong>Webview Panel</strong>（而非侧边栏）架构，并可能需要后台服务来处理截图对比。
              </p>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
};

export default DocsModal;