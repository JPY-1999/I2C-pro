import React, { useState } from 'react';
import { ComponentNode } from '../types';
import { ChevronRight, ChevronDown, Box, Layout, Type as TypeIcon } from 'lucide-react';

interface ComponentTreeProps {
  node: ComponentNode;
  depth?: number;
}

const ComponentTree: React.FC<ComponentTreeProps> = ({ node, depth = 0 }) => {
  const [isOpen, setIsOpen] = useState(true);

  const getIcon = (type: string) => {
    const t = type.toLowerCase();
    if (t.includes('text') || t.includes('label')) return <TypeIcon size={14} className="text-blue-400" />;
    if (t.includes('container') || t.includes('wrapper')) return <Layout size={14} className="text-yellow-400" />;
    return <Box size={14} className="text-green-400" />;
  };

  return (
    <div className="select-none">
      <div 
        className={`flex items-center py-1 px-2 hover:bg-gray-800 rounded cursor-pointer transition-colors border-l-2 ${depth === 0 ? 'border-blue-500' : 'border-gray-700'}`}
        style={{ marginLeft: `${depth * 12}px` }}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
        <span className="mr-1 text-gray-500">
          {node.children && node.children.length > 0 ? (
            isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : <span className="w-[14px] inline-block" />}
        </span>
        <span className="mr-2">{getIcon(node.type)}</span>
        <span className="text-sm font-medium text-gray-200">{node.name}</span>
        <span className="ml-auto text-xs text-gray-500 truncate max-w-[100px] opacity-60">
          {node.type}
        </span>
      </div>
      
      {isOpen && node.children && (
        <div>
          {node.children.map((child, idx) => (
            <ComponentTree key={`${child.id}-${idx}`} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

export default ComponentTree;