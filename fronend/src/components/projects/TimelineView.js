import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  format, 
  addDays, 
  eachDayOfInterval, 
  startOfDay, 
  isSameDay, 
  isToday, 
  differenceInDays, 
  addMonths, 
  startOfMonth, 
  endOfMonth,
  eachMonthOfInterval,
  startOfWeek,
  endOfWeek,
  eachWeekOfInterval,
  isSameMonth,
  addWeeks,
  startOfQuarter,
  endOfQuarter,
  addQuarters,
  eachQuarterOfInterval
} from 'date-fns';
import { formatDate, parseDate } from '../../lib/utils';
import { 
  ChevronLeft, 
  ChevronRight, 
  Users, 
  ListTodo, 
  CalendarDays,
  CalendarRange,
  CalendarFold,
  Maximize2,
  Minimize2,
  Plus
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';

const TimelineView = ({ project, tasks, statuses, users, onTaskClick, onTaskUpdate, onTaskCreate }) => {
  const [viewMode, setViewMode] = useState('Day'); // Day, Week, Month, Quarter
  const [groupBy, setGroupBy] = useState('Status'); // Status, Assignee
  const [currentDate, setCurrentDate] = useState(new Date());
  const [draggingTask, setDraggingTask] = useState(null);
  const [resizingTask, setResizingTask] = useState(null); // 'start' or 'end'
  const containerRef = useRef(null);

  // --- Date Range Calculation ---
  const { dateRange, columns, dayWidth } = useMemo(() => {
    let start, end, cols, dWidth;
    if (viewMode === 'Day') {
      start = startOfMonth(currentDate);
      end = endOfMonth(currentDate); // 1 month exactly
      cols = eachDayOfInterval({ start, end });
      dWidth = 40;
    } else if (viewMode === 'Week') {
      start = startOfWeek(addMonths(currentDate, -2));
      end = addWeeks(start, 24); // ~6 months
      cols = eachWeekOfInterval({ start, end });
      dWidth = 16; 
    } else if (viewMode === 'Month') {
      start = startOfMonth(addMonths(currentDate, -6));
      end = addMonths(start, 18); // 2 years
      cols = eachMonthOfInterval({ start, end });
      dWidth = 5; 
    } else if (viewMode === 'Quarter') {
      start = startOfQuarter(addMonths(currentDate, -12)); // 1 year back
      end = addMonths(start, 36); // 3 years forward
      cols = eachQuarterOfInterval({ start, end });
      dWidth = 2; 
    }
    
    return { dateRange: { start, end }, columns: cols, dayWidth: dWidth };
  }, [currentDate, viewMode]);

  // --- Grouping Logic ---
  const groups = useMemo(() => {
    if (groupBy === 'Status') {
      return statuses.map(s => ({
        id: s.id,
        name: s.name,
        color: s.color,
        tasks: tasks.filter(t => t.status === s.name)
      }));
    } else {
      const assigned = users.map(u => ({
        id: u.id,
        name: u.username,
        color: '#3b82f6',
        tasks: tasks.filter(t => t.assignee_id === u.id)
      }));
      const unassigned = {
        id: 'unassigned',
        name: 'Unassigned',
        color: '#6b7280',
        tasks: tasks.filter(t => !t.assignee_id)
      };
      return [...assigned, unassigned].filter(g => g.tasks.length > 0 || g.id === 'unassigned');
    }
  }, [groupBy, tasks, statuses, users]);

  // --- Interaction Handlers ---
  const handleMouseDown = (e, task, type) => {
    e.stopPropagation();
    if (type === 'move') {
      setDraggingTask({ 
        task, 
        startX: e.clientX, 
        originalStart: parseDate(task.start_date) || new Date(),
        originalEnd: parseDate(task.end_date) || addDays(new Date(), 1)
      });
    } else {
      setResizingTask({ 
        task, 
        type, 
        startX: e.clientX,
        originalDate: type === 'start' ? (parseDate(task.start_date) || new Date()) : (parseDate(task.end_date) || addDays(new Date(), 1))
      });
    }
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!draggingTask && !resizingTask) return;

      const diffX = e.clientX - (draggingTask?.startX || resizingTask?.startX);
      const dayDiff = Math.round(diffX / dayWidth);

      if (dayDiff === 0) return;

      if (draggingTask) {
        // Debounce update or just show ghost? For simplicity, we'll update on mouseup
      }
    };

    const handleMouseUp = (e) => {
      if (draggingTask) {
        const dayDiff = Math.round((e.clientX - draggingTask.startX) / dayWidth);
        const newStart = addDays(draggingTask.originalStart, dayDiff);
        const newEnd = addDays(draggingTask.originalEnd, dayDiff);
        
        onTaskUpdate(draggingTask.task.id, { 
          start_date: formatDate(newStart),
          end_date: formatDate(newEnd)
        });
        setDraggingTask(null);
      }
      if (resizingTask) {
        const dayDiff = Math.round((e.clientX - resizingTask.startX) / dayWidth);
        const newDate = addDays(resizingTask.originalDate, dayDiff);
        
        const updates = resizingTask.type === 'start' 
          ? { start_date: formatDate(newDate) }
          : { end_date: formatDate(newDate) };
          
        onTaskUpdate(resizingTask.task.id, updates);
        setResizingTask(null);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingTask, resizingTask, onTaskUpdate, dayWidth]);

  // --- Rendering Helpers ---
  const getTaskPos = (task) => {
    const start = parseDate(task.start_date) || new Date();
    const end = parseDate(task.end_date) || addDays(new Date(), 1);
    
    const leftDays = differenceInDays(start, dateRange.start);
    const widthDays = differenceInDays(end, start) + 1;
    
    const totalViewDays = differenceInDays(dateRange.end, dateRange.start) + 1;
    
    return {
      left: `${leftDays * dayWidth}px`,
      width: `${widthDays * dayWidth}px`,
      maxWidth: `${(totalViewDays - leftDays) * dayWidth}px`
    };
  };

  return (
    <div className="flex flex-col h-full bg-background rounded-xl border border-border shadow-sm overflow-hidden" data-testid="timeline-view">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-border bg-card/50">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg">
            <Button 
              variant={viewMode === 'Day' ? 'secondary' : 'ghost'} 
              size="sm" 
              onClick={() => setViewMode('Day')}
              className="h-8 px-3 text-xs"
            >
              Day
            </Button>
            <Button 
              variant={viewMode === 'Week' ? 'secondary' : 'ghost'} 
              size="sm" 
              onClick={() => setViewMode('Week')}
              className="h-8 px-3 text-xs"
            >
              Week
            </Button>
            <Button 
              variant={viewMode === 'Month' ? 'secondary' : 'ghost'} 
              size="sm" 
              onClick={() => setViewMode('Month')}
              className="h-8 px-3 text-xs"
            >
              Month
            </Button>
            <Button 
              variant={viewMode === 'Quarter' ? 'secondary' : 'ghost'} 
              size="sm" 
              onClick={() => setViewMode('Quarter')}
              className="h-8 px-3 text-xs"
            >
              Quarter
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => {
              const amount = viewMode === 'Quarter' ? 12 : viewMode === 'Month' ? 6 : 1;
              setCurrentDate(addMonths(currentDate, -amount));
            }}>
              <ChevronLeft size={16} />
            </Button>
            <h3 className="text-sm font-semibold min-w-32 text-center">
              {format(currentDate, 'MMMM yyyy')}
            </h3>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => {
              const amount = viewMode === 'Quarter' ? 12 : viewMode === 'Month' ? 6 : 1;
              setCurrentDate(addMonths(currentDate, amount));
            }}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Select value={groupBy} onValueChange={setGroupBy}>
            <SelectTrigger className="w-36 h-8 text-xs">
              <div className="flex items-center gap-2">
                {groupBy === 'Status' ? <ListTodo size={14} /> : <Users size={14} />}
                <SelectValue />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Status">Group by Status</SelectItem>
              <SelectItem value="Assignee">Group by Assignee</SelectItem>
            </SelectContent>
          </Select>

          <Button size="sm" className="h-8 text-xs shadow-sm" onClick={onTaskCreate}>
            <Plus size={14} className="mr-1" />
            New Task
          </Button>
        </div>
      </div>

      {/* Gantt Area */}
      <div className="flex-1 overflow-auto custom-scrollbar" ref={containerRef}>
        <div className="flex flex-col w-max min-w-full">
          {/* Calendar Header */}
          <div className="flex sticky top-0 z-40 bg-card border-b border-border shadow-sm">
            <div className="w-64 flex-shrink-0 border-r border-border p-4 bg-card sticky left-0 z-50">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {groupBy === 'Status' ? 'Status' : 'Assignee'}
              </span>
            </div>
            <div className="flex">
              {columns.map((col, i) => {
                let colDays = 1;
                if (viewMode === 'Week') colDays = 7;
                else if (viewMode === 'Month') colDays = differenceInDays(addMonths(col, 1), col);
                else if (viewMode === 'Quarter') colDays = differenceInDays(addMonths(col, 3), col);
                
                const w = colDays * dayWidth;
                
                return (
                  <div 
                    key={i} 
                    style={{ width: `${w}px` }}
                    className={`flex-shrink-0 flex flex-col items-center justify-center border-r border-border/50 text-[10px] h-14
                    ${viewMode === 'Day' && isToday(col) ? 'bg-[hsl(100,100%,50%,0.15)]' : ''}
                    ${viewMode === 'Day' && (col.getDay() === 0 || col.getDay() === 6) ? 'bg-secondary/20' : ''}
                    ${viewMode !== 'Day' ? 'bg-card/50' : ''}`}
                  >
                    {viewMode === 'Day' && (
                      <>
                        <span className="text-muted-foreground font-medium">{format(col, 'EEE')}</span>
                        <span className={`mt-1 font-bold w-6 h-6 flex items-center justify-center rounded-full ${isToday(col) ? 'bg-[hsl(100,100%,50%)] text-black' : 'text-foreground'}`}>
                          {format(col, 'd')}
                        </span>
                      </>
                    )}
                    {viewMode === 'Week' && (
                      <>
                        <span className="text-muted-foreground font-medium text-[10px]">W{format(col, 'w')}</span>
                        <span className="font-bold text-foreground mt-1 text-xs">{format(col, 'd MMM')}</span>
                      </>
                    )}
                    {viewMode === 'Month' && (
                      <>
                        <span className="text-muted-foreground font-medium">{format(col, 'yyyy')}</span>
                        <span className="font-bold text-foreground mt-1 text-sm">{format(col, 'MMM')}</span>
                      </>
                    )}
                    {viewMode === 'Quarter' && (
                      <>
                        <span className="text-muted-foreground font-medium text-[10px]">{format(col, 'yyyy')}</span>
                        <span className="font-bold text-foreground mt-1 text-xs">
                          Q{format(col, 'Q')} <span className="hidden sm:inline">({format(col, 'Q') === '1' ? 'Jan-Mar' : format(col, 'Q') === '2' ? 'Apr-Jun' : format(col, 'Q') === '3' ? 'Jul-Sep' : 'Oct-Dec'})</span>
                        </span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Groups & Tasks - Discrete Rows Per Task */}
          {groups.map((group) => (
            <div key={group.id}>
              {/* Group Header */}
              <div className="flex border-b border-border/50 bg-secondary/5 hover:bg-secondary/10 transition-colors">
                <div className="w-64 flex-shrink-0 border-r border-border p-3 flex flex-col justify-center sticky left-0 z-30 bg-card">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: group.color }} />
                    <span className="text-sm font-semibold truncate text-foreground">{group.name}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground ml-4">{group.tasks.length} task{group.tasks.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex-1 border-l border-border/30"></div>
              </div>

              {/* Individual Task Rows */}
              {group.tasks.map((task, taskIndex) => {
                const pos = getTaskPos(task);
                const taskColor = task.color_hex || '#3b82f6';
                
                return (
                  <div key={task.id} className="flex border-b border-border/30 hover:bg-primary/5 transition-colors group/task">
                    {/* Task Label Cell */}
                    <div className="w-64 flex-shrink-0 border-r border-border p-2 flex flex-col justify-center text-xs sticky left-0 z-30 bg-card group-hover/task:bg-muted/50 transition-colors">
                      <span className="font-mono font-bold text-muted-foreground">{task.task_number}</span>
                      <span className="font-medium text-foreground truncate">{task.title}</span>
                    </div>
                    
                    {/* Task Timeline Cell */}
                    <div className="relative flex-1 min-h-[48px] py-1.5">
                      {/* Vertical grid lines */}
                      <div className="absolute inset-0 flex pointer-events-none">
                        {columns.map((col, i) => {
                          let colDays = 1;
                          if (viewMode === 'Week') colDays = 7;
                          else if (viewMode === 'Month') colDays = differenceInDays(addMonths(col, 1), col);
                          else if (viewMode === 'Quarter') colDays = differenceInDays(addMonths(col, 3), col);
                          const w = colDays * dayWidth;
                          
                          return (
                            <div 
                              key={i} 
                              style={{ width: `${w}px` }}
                              className={`flex-shrink-0 border-r border-border/20 
                                ${viewMode === 'Day' && (col.getDay() === 0 || col.getDay() === 6) ? 'bg-secondary/5' : ''}
                                ${viewMode !== 'Day' && i % 2 === 0 ? 'bg-secondary/5' : ''}
                              `} 
                            />
                          );
                        })}
                      </div>

                      {/* Today marker */}
                      {startOfDay(new Date()) >= dateRange.start && startOfDay(new Date()) <= dateRange.end && (
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-[hsl(100,100%,50%)] z-10 opacity-60" 
                          style={{ left: `${differenceInDays(startOfDay(new Date()), dateRange.start) * dayWidth + (viewMode === 'Day' ? 20 : 0)}px` }}
                        />
                      )}

                      {/* Due Date marker */}
                      {project.due_date && parseDate(project.due_date) >= dateRange.start && parseDate(project.due_date) <= dateRange.end && (
                        <div 
                          className="absolute top-0 bottom-0 w-[2px] bg-red-500 z-20 shadow-[0_0_8px_rgba(239,68,68,0.6)]" 
                          style={{ left: `${differenceInDays(parseDate(project.due_date), dateRange.start) * dayWidth + (viewMode === 'Day' ? 20 : 0)}px` }}
                          title={`Deadline: ${new Date(project.due_date).toLocaleDateString()}`}
                        />
                      )}

                      {/* Task Bar */}
                      {task.start_date && (
                        <div 
                          className="absolute h-8 rounded-md shadow-md border-2 flex items-center px-2 cursor-move group/bar hover:shadow-lg transition-all z-10"
                          style={{ 
                            left: pos.left, 
                            width: pos.width,
                            backgroundColor: taskColor + '20',
                            borderColor: taskColor,
                            top: '50%',
                            transform: 'translateY(-50%)'
                          }}
                          onClick={(e) => { e.stopPropagation(); onTaskClick(task); }}
                          onMouseDown={(e) => handleMouseDown(e, task, 'move')}
                        >
                          {/* Resize handles */}
                          <div 
                            className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-opacity-100 rounded-l-md opacity-0 group-hover/bar:opacity-100 transition-opacity"
                            style={{ backgroundColor: taskColor + '50' }}
                            onMouseDown={(e) => handleMouseDown(e, task, 'start')}
                          />
                          <div 
                            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-opacity-100 rounded-r-md opacity-0 group-hover/bar:opacity-100 transition-opacity"
                            style={{ backgroundColor: taskColor + '50' }}
                            onMouseDown={(e) => handleMouseDown(e, task, 'end')}
                          />

                          <span className="text-[10px] font-bold truncate text-foreground select-none sticky left-[264px]">
                            {task.title}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TimelineView;
