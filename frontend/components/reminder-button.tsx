"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch } from "@/store/hooks";
import { remindInvoice, createSchedule } from "@/store/slices/reminderSlice";
import { useToast } from "@/components/ui/use-toast";
import { Bell, Clock, Send } from "lucide-react";

interface ReminderButtonProps {
  invoiceId: string;
  invoiceNumber?: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
}

export function ReminderButton({
  invoiceId,
  invoiceNumber,
  variant = "default",
  size = "default",
}: ReminderButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const { toast } = useToast();
  const dispatch = useAppDispatch();

  const handleSendNow = async () => {
    try {
      setLoading(true);
      await dispatch(remindInvoice({ invoiceId })).unwrap();
      toast({
        title: "Success",
        description: "Reminder sent successfully!",
      });
      setIsOpen(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to send reminder",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSchedule = async () => {
    if (!scheduleDate || !scheduleTime) {
      toast({
        title: "Validation Error",
        description: "Please select date and time",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      // Create date in local timezone and preserve the local time representation
      const [year, month, day] = scheduleDate.split('-').map(Number);
      const [hours, minutes] = scheduleTime.split(':').map(Number);
      const scheduledAt = new Date(year, month - 1, day, hours, minutes).toISOString();

      // Validate that the scheduled time is in the future
      const scheduledDate = new Date(scheduledAt);
      const now = new Date();
      if (scheduledDate <= now) {
        toast({
          title: "Validation Error",
          description: "Scheduled time must be in the future",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      await dispatch(createSchedule({
        invoiceId,
        data: {
          scheduledAt,
          message: customMessage || undefined,
        }
      })).unwrap();

      toast({
        title: "Success",
        description: "Reminder scheduled successfully!",
      });

      setIsOpen(false);
      setScheduleDate("");
      setScheduleTime("");
      setCustomMessage("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to schedule reminder",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size}>
          <Bell className="mr-2 h-4 w-4" />
          Send Reminder
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send Payment Reminder</DialogTitle>
          <DialogDescription>
            {invoiceNumber && `Invoice: ${invoiceNumber}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-4">
            <Button
              className="w-full"
              onClick={handleSendNow}
              disabled={loading}
            >
              <Send className="mr-2 h-4 w-4" />
              Send Reminder Now
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">
                  Or schedule for later
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="schedule-date">Date</Label>
                <Input
                  id="schedule-date"
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="schedule-time">Time</Label>
                <Input
                  id="schedule-time"
                  type="time"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="custom-message">Custom Message (Optional)</Label>
              <Input
                id="custom-message"
                placeholder="Add a personal message"
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSchedule} disabled={loading || !scheduleDate || !scheduleTime}>
            <Clock className="mr-2 h-4 w-4" />
            Schedule Reminder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
