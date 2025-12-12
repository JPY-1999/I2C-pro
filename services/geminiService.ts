import { GoogleGenAI } from "@google/genai";
import { AnalysisResult } from "../types";

// Helper to get client with current key
const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment.");
  }
  return new GoogleGenAI({ apiKey });
};

export const analyzeImageStructure = async (base64Image: string): Promise<AnalysisResult> => {
  const ai = getAiClient();
  
  const prompt = `
    你是一位实现 'DesignCoder' 方法论的计算机视觉与 UI 架构专家。
    
    任务：将此 UI 截图递归分割成层级组件树，并检测每个组件的边界框。
    
    指南：
    1. 识别根容器。
    2. 拆解主要部分（头部、侧边栏、Hero 区域、底部）。
    3. 递归识别原子元素（按钮、输入框、文本）。
    4. 对于每个节点，必须提供 'visualContext'（视觉上下文）。
    5. **关键**：对于每个节点，必须提供 'boundingBox'。格式为 [ymin, xmin, ymax, xmax]，数值范围 0 到 1000 (归一化坐标)。
    
    请输出纯 JSON 格式，不要包含 Markdown 代码块。格式如下：
    {
      "summary": "设计布局的高层摘要 (中文)",
      "root": {
        "id": "unique_id",
        "name": "组件名称",
        "type": "UI 元素类型 (container, button, image, text, input, icon)",
        "description": "用途描述",
        "visualContext": "视觉细节",
        "boundingBox": [0, 0, 1000, 1000], 
        "children": []
      }
    }

    请确保所有描述性文本使用简体中文。
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: base64Image } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        systemInstruction: "你是一个精准的 UI 分析器。必须返回准确的边界框坐标。",
        thinkingConfig: { thinkingBudget: 1024 } 
      }
    });

    if (!response.text) throw new Error("Gemini 没有返回响应");
    
    // Clean up potentially wrapped JSON
    let jsonStr = response.text.trim();
    if (jsonStr.startsWith("```json")) {
      jsonStr = jsonStr.replace(/^```json\n/, "").replace(/\n```$/, "");
    } else if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.replace(/^```\n/, "").replace(/\n```$/, "");
    }

    return JSON.parse(jsonStr) as AnalysisResult;

  } catch (error) {
    console.error("Analysis failed:", error);
    throw error;
  }
};

export const generateCodeFromTree = async (tree: AnalysisResult, base64Image: string): Promise<string> => {
  const ai = getAiClient();

  const prompt = `
    You are a Senior React & Tailwind Engineer.
    
    Task: specific implementation of the provided UI Design based on the analysis.
    
    Input:
    1. A Hierarchical Component Tree (JSON) describing the structure (in Chinese).
    2. The Original Reference Image.
    
    Requirements:
    - Output a SINGLE FILE React Functional Component.
    - Name the main component 'App' and export it as default: 'export default function App() { ... }'.
    - Use 'lucide-react' for icons.
    - Use Tailwind CSS for ALL styling.
    - Ensure the design matches the reference image as closely as possible, using the structure defined in the tree.
    - The code must be ready to run in a browser sandbox (Babel standalone).
    - Do NOT include markdown code blocks like \`\`\`tsx. Just return the raw code.
    - Use 'React.useState', 'React.useEffect' explicitly if needed, or destructure them from React.
    
    Component Tree Summary: ${JSON.stringify(tree.summary)}
    Component Tree Structure: ${JSON.stringify(tree.root)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", 
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: base64Image } },
          { text: prompt }
        ]
      }
    });

    let code = response.text || "";
    // Cleanup potential markdown
    code = code.replace(/```tsx/g, '').replace(/```typescript/g, '').replace(/```/g, '');
    return code;

  } catch (error) {
    console.error("Generation failed:", error);
    throw error;
  }
};

export const refineCode = async (
  originalImage: string, 
  currentSnapshot: string, 
  currentCode: string
): Promise<{ code: string; critique: string }> => {
  const ai = getAiClient();

  const prompt = `
    你是 DesignCoder 系统的“自纠正”模块。
    
    输入：
    1. 图片 A：原始参考设计。
    2. 图片 B：当前生成代码的截图。
    3. 当前的 React 代码。
    
    任务：
    1. 视觉对比图片 A 和图片 B。
    2. 找出差异（例如：“按钮颜色太浅”、“头部缺少内边距”、“字体太小”）。
    3. 重写 React 代码以修复这些问题。
    4. 确保主组件仍命名为 'App' 并默认导出。
    
    输出格式（纯 JSON）：
    {
      "critique": "发现并修复的问题列表（请使用简体中文列出）。",
      "code": "完整的修正后的 React 组件代码。"
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { inlineData: { mimeType: "image/png", data: originalImage } }, // Image A
          { inlineData: { mimeType: "image/png", data: currentSnapshot } }, // Image B
          { text: `Current Code:\n${currentCode}\n\n${prompt}` }
        ]
      },
      config: {
        responseMimeType: "application/json",
      }
    });

    if (!response.text) throw new Error("无响应");
    
    let jsonStr = response.text.trim();
    if (jsonStr.startsWith("```json")) {
      jsonStr = jsonStr.replace(/^```json\n/, "").replace(/\n```$/, "");
    } else if (jsonStr.startsWith("```")) {
      jsonStr = jsonStr.replace(/^```\n/, "").replace(/\n```$/, "");
    }

    return JSON.parse(jsonStr);

  } catch (error) {
    console.error("Refinement failed:", error);
    throw error;
  }
};