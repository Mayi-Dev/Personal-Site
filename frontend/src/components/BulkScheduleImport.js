import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Upload } from 'lucide-react';
import { createBulkSchedules } from '../utils/api';
import { toast } from 'sonner';

const BulkScheduleImport = ({ ambassadors, onSuccess }) => {
  const [open, setOpen] = useState(false);
  const [pasteData, setPasteData] = useState('');
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!pasteData.trim()) {
      toast.error('Please paste schedule data');
      return;
    }

    setLoading(true);
    try {
      const lines = pasteData.trim().split('\n');
      const schedules = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const parts = line.split('\t');
        if (parts.length < 3) continue;

        const weekDate = parts[0].trim();
        const ambassadorName = parts[1].trim();
        const shifts = parseInt(parts[2]);

        const ambassador = ambassadors.find(a => 
          a.name.toLowerCase().includes(ambassadorName.toLowerCase())
        );

        if (!ambassador) {
          toast.error(`Ambassador not found: ${ambassadorName}`);
          continue;
        }

        if (isNaN(shifts) || shifts < 0) {
          toast.error(`Invalid shifts for ${ambassadorName}: ${parts[2]}`);
          continue;
        }

        schedules.push({
          week_start_date: weekDate,
          ambassador_id: ambassador.ambassador_id,
          shifts_scheduled: shifts
        });
      }

      if (schedules.length === 0) {
        toast.error('No valid schedules found');
        setLoading(false);
        return;
      }

      await createBulkSchedules(schedules);
      toast.success(`Successfully imported ${schedules.length} schedules!`);
      setPasteData('');
      setOpen(false);
      if (onSuccess) onSuccess();
    } catch (error) {
      toast.error('Failed to import schedules');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          data-testid="bulk-import-schedules-button"
          className="border-white/10 hover:bg-background"
        >
          <Upload size={16} className="mr-2" />
          Bulk Import
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-white/10 max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-foreground">Bulk Import Schedules</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="bulk-schedule-data">Paste Schedule Data (Tab-separated)</Label>
            <Textarea
              id="bulk-schedule-data"
              data-testid="bulk-schedule-textarea"
              value={pasteData}
              onChange={(e) => setPasteData(e.target.value)}
              placeholder="Week Date (YYYY-MM-DD)\tAmbassador Name\tShifts\n\nExample:\n2026-02-09\tAUDREY\t5\n2026-02-09\tAMAHLE\t4\n2026-02-16\tAUDREY\t3"
              rows={12}
              className="font-mono text-sm bg-background border-white/10"
            />
            <p className="text-xs text-muted-foreground mt-2">
              Format: Week Start Date (Monday), Ambassador Name, Number of Shifts
            </p>
          </div>

          <div className="bg-background/50 p-4 rounded">
            <p className="text-sm font-semibold mb-2">Available Ambassadors:</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {ambassadors.slice(0, 10).map(a => (
                <span key={a.ambassador_id} className="text-muted-foreground">• {a.name}</span>
              ))}
            </div>
          </div>

          <Button 
            onClick={handleImport}
            data-testid="import-schedules-submit-button"
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            disabled={loading}
          >
            {loading ? 'Importing...' : 'Import Schedules'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BulkScheduleImport;