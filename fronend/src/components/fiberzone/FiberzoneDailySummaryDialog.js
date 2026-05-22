import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Plus, Edit, Trash2, Calendar as CalendarIcon, Clock, MapPin, User } from 'lucide-react';
import moment from 'moment';

export const FiberzoneDailySummaryDialog = ({
    open,
    onOpenChange,
    selectedDate,
    currentHoliday,
    currentDailySchedules,
    handleEdit,
    handleDelete,
    canEdit,
    handleAddScheduleFromSummary,
    users
}) => {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col" data-testid="fiberzone-daily-summary-dialog">
                <DialogHeader className="pb-4 border-b">
                    <div className="flex items-center justify-between">
                        <DialogTitle className="flex items-center space-x-2 text-[#76a15a]">
                            <CalendarIcon size={20} />
                            <span>Daily Summary - {moment(selectedDate).format('MMMM DD, YYYY')}</span>
                        </DialogTitle>
                        {canEdit && (
                            <Button
                                size="sm"
                                className="bg-[#9AD872] hover:bg-[#8bc964] text-white"
                                onClick={handleAddScheduleFromSummary}
                            >
                                <Plus size={16} className="mr-1" />
                                Add Schedule
                            </Button>
                        )}
                    </div>
                    <DialogDescription>
                        List of technician schedules for this day.
                    </DialogDescription>
                    {currentHoliday && (
                        <div className="mt-4 p-3 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-lg flex items-center space-x-3 text-red-600 dark:text-red-400">
                            <div className="bg-red-200 dark:bg-red-500/20 p-2 rounded-full">
                                <CalendarIcon size={18} className="text-red-500" />
                            </div>
                            <div>
                                <p className="font-bold text-sm uppercase tracking-wider text-[10px]">Public Holiday</p>
                                <p className="text-sm font-semibold">{currentHoliday.description}</p>
                            </div>
                        </div>
                    )}
                </DialogHeader>

                <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 [&::-webkit-scrollbar-thumb]:rounded-full">
                    {currentDailySchedules.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                            <CalendarIcon size={48} className="mb-4 text-slate-200" />
                            <p className="font-medium">No schedules for this day</p>
                        </div>
                    ) : (
                        currentDailySchedules.map(schedule => (
                            <Card
                                key={schedule.id}
                                className="hover:shadow-md transition-shadow border-l-4 border-l-[#9AD872]"
                                onClick={() => handleEdit(schedule)}
                            >
                                <CardHeader className="p-4 pb-2">
                                    <CardTitle className="text-base flex justify-between items-center group">
                                        <span className="font-bold text-slate-800">{schedule.title}</span>
                                        <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                                            {canEdit && (
                                                <>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                                                        onClick={() => handleEdit(schedule)}
                                                    >
                                                        <Edit size={16} />
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-red-400 hover:text-red-600 hover:bg-red-50"
                                                        onClick={() => handleDelete(schedule.id)}
                                                    >
                                                        <Trash2 size={16} />
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-4 pt-0 space-y-3">
                                    <div className="flex justify-between items-start gap-4">
                                        <div className="flex-1 space-y-2">
                                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                                <User size={14} className="text-[#9AD872]" />
                                                <span className="font-medium">{schedule.user_name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                                <MapPin size={14} className="text-[#9AD872]" />
                                                <span>{schedule.site_name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                                <Clock size={14} className="text-slate-400" />
                                                <span>
                                                    {moment(schedule.start_time).format('HH:mm')} — {moment(schedule.end_time).format('HH:mm')}
                                                </span>
                                            </div>
                                        </div>
                                        {(() => {
                                            const scheduleUser = users.find(u => u.id === schedule.user_id);
                                            const photoData = scheduleUser?.profile_photo;
                                            return (
                                                <Avatar className="h-12 w-12 border border-slate-100 flex-shrink-0 shadow-sm">
                                                    {photoData ? (
                                                        <AvatarImage src={`data:image/jpeg;base64,${photoData}`} alt={schedule.user_name} />
                                                    ) : (
                                                        <AvatarFallback className="bg-slate-50 text-slate-400">
                                                            {schedule.user_name?.substring(0, 2).toUpperCase()}
                                                        </AvatarFallback>
                                                    )}
                                                </Avatar>
                                            );
                                        })()}
                                    </div>
                                    {schedule.created_by_name && (
                                        <div className="pt-2 border-t border-slate-50">
                                            <p className="text-[10px] text-slate-400">Created by: {schedule.created_by_name}</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};
