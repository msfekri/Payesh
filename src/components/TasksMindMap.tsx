import React, { useMemo } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { X, Network } from 'lucide-react';
import { Task, Category } from '../store';
import { cn } from '../lib/utils';

interface MindMapNodeData {
    id: string;
    title: string;
    color?: string;
    task?: Task;
    children: MindMapNodeData[];
}

function buildTree(tasks: Task[], categories: Category[], matchedTaskIds: Set<string>, ancestorTaskIds: Set<string>): MindMapNodeData[] {
    const rootNodes: MindMapNodeData[] = [];
    
    // Helper to recursively build task children
    const buildTaskNode = (task: Task): MindMapNodeData => {
        const childTasks = tasks.filter(t => t.parentId === task.id && (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)));
        return {
            id: task.id,
            title: task.title,
            task: task,
            children: childTasks.map(buildTaskNode)
        };
    };

    // Uncategorized tasks
    const uncategorizedTasks = tasks.filter(t => t.categoryId === null && t.parentId === null && (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)));
    if (uncategorizedTasks.length > 0) {
        rootNodes.push({
            id: 'uncategorized',
            title: 'غیر دسته‌بندی شده',
            color: '#9CA3AF',
            children: uncategorizedTasks.map(buildTaskNode)
        });
    }

    // Categories
    categories.forEach(cat => {
        const catTasks = tasks.filter(t => t.categoryId === cat.id && t.parentId === null && (matchedTaskIds.has(t.id) || ancestorTaskIds.has(t.id)));
        if (catTasks.length > 0) {
            // Map category color to hex roughly
            let hex = '#9CA3AF';
            switch(cat.color) {
                case 'red': hex = '#EF4444'; break;
                case 'green': hex = '#22C55E'; break;
                case 'blue': hex = '#3B82F6'; break;
                case 'yellow': hex = '#EAB308'; break;
                case 'purple': hex = '#A855F7'; break;
                case 'brown': hex = '#8B4513'; break;
                case 'cream': hex = '#D4D4D8'; break;
                case 'black': hex = '#1F2937'; break;
            }
            
            rootNodes.push({
                id: `cat-${cat.id}`,
                title: cat.name,
                color: hex,
                children: catTasks.map(buildTaskNode)
            });
        }
    });

    return rootNodes;
}

const TreeNode = ({ data, onEditTask }: { key?: any, data: MindMapNodeData, onEditTask: (task: Task) => void }) => {
    const hasChildren = data.children.length > 0;
    
    return (
        <div className="flex items-center">
            {/* Node Box */}
            <div 
                onClick={() => data.task && onEditTask(data.task)}
                className={cn(
                    "border-2 shadow-sm rounded-xl px-4 py-2 min-w-[120px] max-w-[200px] text-center font-bold text-sm z-10 shrink-0",
                    data.task ? "bg-white border-gray-200 cursor-pointer hover:border-blue-400 hover:shadow-md transition-all" : "text-white cursor-default"
                )}
                style={!data.task ? { backgroundColor: data.color || '#9CA3AF', borderColor: data.color || '#9CA3AF' } : {}}
            >
                <div className="line-clamp-3">{data.title}</div>
            </div>
            
            {/* Children */}
            {hasChildren && (
                <div className="flex items-center">
                    {/* Trunk */}
                    <div className="w-8 h-[2px] bg-gray-300 shrink-0"></div>
                    
                    {/* Children Container */}
                    <div className="flex flex-col justify-center relative">
                        {data.children.map((child, idx) => {
                            const isFirst = idx === 0;
                            const isLast = idx === data.children.length - 1;
                            const isOnly = data.children.length === 1;
                            
                            return (
                                <div key={child.id} className="flex items-center relative py-2">
                                    {/* Spine segment */}
                                    {!isOnly && (
                                        <div className={cn("absolute right-0 w-[2px] bg-gray-300", 
                                            isFirst ? "top-1/2 bottom-0" : 
                                            isLast ? "top-0 bottom-1/2" : 
                                            "top-0 bottom-0"
                                        )}></div>
                                    )}
                                    
                                    {/* Branch */}
                                    <div className="w-8 h-[2px] bg-gray-300 shrink-0"></div>
                                    
                                    <TreeNode data={child} onEditTask={onEditTask} />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
};

export function TasksMindMap({ 
    isOpen, 
    onClose, 
    tasks, 
    categories, 
    onEditTask,
    matchedTaskIds,
    ancestorTaskIds,
    activeTab
}: { 
    isOpen: boolean, 
    onClose: () => void, 
    tasks: Task[], 
    categories: Category[], 
    onEditTask: (task: Task) => void,
    matchedTaskIds: Set<string>,
    ancestorTaskIds: Set<string>,
    activeTab: 'tasks' | 'routines'
}) {
    if (!isOpen) return null;

    // Filter tasks based on activeTab before building tree
    const tabTasks = tasks.filter(t => t.isRoutine === (activeTab === 'routines'));
    const rootNodes = useMemo(() => buildTree(tabTasks, categories, matchedTaskIds, ancestorTaskIds), [tabTasks, categories, matchedTaskIds, ancestorTaskIds]);

    return (
        <div className="fixed inset-0 z-[100] bg-[#F5F7FA] flex flex-col w-[100vw] h-[100dvh] rtl" dir="rtl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-white border-b border-[#EEEEEE] shadow-sm z-20 shrink-0">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center">
                        <Network className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-800">نقشه ذهنی</h2>
                        <p className="text-[10px] text-gray-500 font-bold">بزرگنمایی و جابجایی آزادانه | کلیک برای ویرایش</p>
                    </div>
                </div>
                <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-gray-100 hover:bg-red-50 hover:text-red-600 rounded-full text-gray-700 transition-colors">
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Mind Map Canvas */}
            <div className="flex-1 overflow-hidden relative cursor-grab active:cursor-grabbing">
                <TransformWrapper
                    initialScale={1}
                    minScale={0.1}
                    maxScale={3}
                    centerOnInit={true}
                    limitToBounds={false}
                    wheel={{ step: 0.1 }}
                >
                    {({ zoomIn, zoomOut, resetTransform }) => (
                        <>
                            <div className="absolute bottom-6 right-6 z-10 flex flex-col gap-2 bg-white p-1.5 rounded-lg shadow-lg border border-[#EEEEEE]">
                                <button className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-md text-xl font-bold transition-colors" title="بزرگنمایی" onClick={() => zoomIn()}>+</button>
                                <button className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-md text-2xl font-bold border-t border-[#EEEEEE] transition-colors" title="کوچکنمایی" onClick={() => zoomOut()}>-</button>
                                <button className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded-md text-xs font-bold border-t border-[#EEEEEE] transition-colors" title="نمایش کل" onClick={() => resetTransform()}>R</button>
                            </div>
                            <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }} contentStyle={{ padding: '100px', minWidth: '100%', minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <div className="flex flex-col gap-16 py-12">
                                    {rootNodes.map(node => (
                                        <TreeNode key={node.id} data={node} onEditTask={onEditTask} />
                                    ))}
                                    {rootNodes.length === 0 && (
                                        <div className="text-gray-400 font-bold text-lg">تسک یا دسته‌بندی مطابق با فیلتر یافت نشد.</div>
                                    )}
                                </div>
                            </TransformComponent>
                        </>
                    )}
                </TransformWrapper>
            </div>
        </div>
    );
}
