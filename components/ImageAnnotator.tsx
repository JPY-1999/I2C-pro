import React, { useState, useRef, useEffect } from 'react';
import { ComponentNode } from '../types';
import { MousePointer, Edit2, Check } from 'lucide-react';

interface ImageAnnotatorProps {
  imageSrc: string;
  rootNode: ComponentNode;
  onUpdateNode: (node: ComponentNode) => void;
}

// Colors for different component types
const TYPE_COLORS: Record<string, string> = {
  container: '#FBBF24', // Amber
  text: '#60A5FA',      // Blue
  button: '#34D399',    // Emerald
  image: '#F472B6',     // Pink
  input: '#A78BFA',     // Violet
  icon: '#F87171',      // Red
  default: '#9CA3AF'    // Gray
};

const ImageAnnotator: React.FC<ImageAnnotatorProps> = ({ imageSrc, rootNode, onUpdateNode }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");

  // Resize State
  const [resizing, setResizing] = useState<{ id: string, corner: string, startX: number, startY: number, startBox: number[] } | null>(null);

  useEffect(() => {
    if (containerRef.current) {
       // Simple responsive scaling assumption
       const rect = containerRef.current.getBoundingClientRect();
       // This is an approximation. Ideally we load the image natural size.
    }
  }, [imageSrc]);

  // Flatten tree for rendering boxes
  const getAllNodes = (node: ComponentNode): ComponentNode[] => {
    let list = [node];
    if (node.children) {
      node.children.forEach(c => list = list.concat(getAllNodes(c)));
    }
    return list;
  };

  const nodes = getAllNodes(rootNode);
  const selectedNode = nodes.find(n => n.id === selectedId);

  // Update a specific node in the tree recursively
  const updateNodeInTree = (current: ComponentNode, targetId: string, updates: Partial<ComponentNode>): ComponentNode => {
    if (current.id === targetId) {
      return { ...current, ...updates };
    }
    if (current.children) {
      return {
        ...current,
        children: current.children.map(child => updateNodeInTree(child, targetId, updates))
      };
    }
    return current;
  };

  const handleBoxClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSelectedId(id);
    const node = nodes.find(n => n.id === id);
    if (node) {
      setEditName(node.name);
      setEditType(node.type);
      setIsEditing(true);
    }
  };

  const handleSaveEdit = () => {
    if (!selectedId) return;
    const newRoot = updateNodeInTree(rootNode, selectedId, { name: editName, type: editType });
    onUpdateNode(newRoot);
    setIsEditing(false);
  };

  const getBoxStyle = (node: ComponentNode) => {
    if (!node.boundingBox) return { display: 'none' };
    const [ymin, xmin, ymax, xmax] = node.boundingBox;
    
    // Gemini returns 0-1000 coordinate space
    const top = ymin / 10 + '%';
    const left = xmin / 10 + '%';
    const width = (xmax - xmin) / 10 + '%';
    const height = (ymax - ymin) / 10 + '%';

    const color = TYPE_COLORS[node.type.toLowerCase()] || TYPE_COLORS.default;
    const isSelected = selectedId === node.id;
    const isHovered = hoveredId === node.id;

    return {
      top, left, width, height,
      borderColor: color,
      backgroundColor: isSelected ? `${color}33` : 'transparent', // 20% opacity
      zIndex: isSelected ? 50 : (1000 - (xmax-xmin)), // Smaller boxes on top
    };
  };

  // Resizing Logic
  const handleMouseDown = (e: React.MouseEvent, id: string, corner: string, box: number[]) => {
    e.stopPropagation();
    e.preventDefault();
    setResizing({ id, corner, startX: e.clientX, startY: e.clientY, startBox: [...box] });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizing || !containerRef.current) return;
      
      const rect = containerRef.current.getBoundingClientRect();
      const deltaX = ((e.clientX - resizing.startX) / rect.width) * 1000;
      const deltaY = ((e.clientY - resizing.startY) / rect.height) * 1000;

      let [ymin, xmin, ymax, xmax] = resizing.startBox;

      if (resizing.corner.includes('t')) ymin += deltaY;
      if (resizing.corner.includes('b')) ymax += deltaY;
      if (resizing.corner.includes('l')) xmin += deltaX;
      if (resizing.corner.includes('r')) xmax += deltaX;

      // Constrain
      ymin = Math.max(0, Math.min(ymin, ymax - 10));
      ymax = Math.min(1000, Math.max(ymax, ymin + 10));
      xmin = Math.max(0, Math.min(xmin, xmax - 10));
      xmax = Math.min(1000, Math.max(xmax, xmin + 10));

      const newRoot = updateNodeInTree(rootNode, resizing.id, { boundingBox: [ymin, xmin, ymax, xmax] });
      onUpdateNode(newRoot);
    };

    const handleMouseUp = () => {
      setResizing(null);
    };

    if (resizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizing, rootNode, onUpdateNode]);


  return (
    <div className="flex flex-col h-full">
      {/* Editor Bar */}
      <div className="h-12 border-b border-gray-800 bg-gray-900 px-4 flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-400 flex items-center gap-2">
          <MousePointer size={14} /> 交互式结构编辑器
        </span>
        
        {selectedNode && (
           <div className="flex items-center gap-2">
             <select 
               value={editType} 
               onChange={(e) => {
                 setEditType(e.target.value);
                 // Auto-save on change for smoother UX
                 const newRoot = updateNodeInTree(rootNode, selectedNode.id, { type: e.target.value });
                 onUpdateNode(newRoot);
               }}
               className="bg-gray-800 text-xs text-white border border-gray-700 rounded px-2 py-1 focus:outline-none focus:border-blue-500"
             >
               {Object.keys(TYPE_COLORS).filter(k => k!=='default').map(t => (
                 <option key={t} value={t}>{t}</option>
               ))}
               <option value="other">other</option>
             </select>
             <input 
               type="text" 
               value={editName}
               onChange={(e) => setEditName(e.target.value)}
               onBlur={handleSaveEdit}
               className="bg-gray-800 text-xs text-white border border-gray-700 rounded px-2 py-1 w-24 focus:outline-none focus:border-blue-500"
             />
           </div>
        )}
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-auto bg-gray-900/50 p-4 relative" ref={containerRef}>
        <div className="relative inline-block w-full">
          <img src={imageSrc} alt="Analysis Target" className="w-full h-auto block select-none rounded border border-gray-800" />
          
          {nodes.map(node => {
            if (!node.boundingBox) return null;
            const isSelected = selectedId === node.id;
            
            return (
              <div
                key={node.id}
                className={`absolute border-2 transition-opacity cursor-pointer ${hoveredId && hoveredId !== node.id && !isSelected ? 'opacity-30' : 'opacity-100'}`}
                style={getBoxStyle(node)}
                onMouseEnter={() => setHoveredId(node.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={(e) => handleBoxClick(e, node.id)}
              >
                {/* Label Tag */}
                {isSelected && (
                  <div 
                    className="absolute -top-6 left-0 px-2 py-0.5 text-[10px] text-white font-bold rounded shadow-sm whitespace-nowrap z-50"
                    style={{ backgroundColor: TYPE_COLORS[node.type.toLowerCase()] || TYPE_COLORS.default }}
                  >
                    {node.type}: {node.name}
                  </div>
                )}

                {/* Resize Handles (Only when selected) */}
                {isSelected && (
                  <>
                    {/* Top Left */}
                    <div 
                      className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-nw-resize z-50"
                      onMouseDown={(e) => handleMouseDown(e, node.id, 'tl', node.boundingBox!)} 
                    />
                    {/* Bottom Right */}
                    <div 
                      className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border border-blue-500 rounded-full cursor-se-resize z-50"
                      onMouseDown={(e) => handleMouseDown(e, node.id, 'br', node.boundingBox!)} 
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ImageAnnotator;
