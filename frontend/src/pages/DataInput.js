import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Upload, Plus, Trash2 } from 'lucide-react';
import { getAmbassadors, getBottles, createBulkSalesEntries, getSalesEntries, deleteSalesEntry } from '../utils/api';
import { getMondayOfWeek, formatCurrency } from '../utils/dates';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';

const DataInput = () => {
  const [weekStartDate, setWeekStartDate] = useState(getMondayOfWeek());
  const [ambassadors, setAmbassadors] = useState([]);
  const [bottles, setBottles] = useState([]);
  const [pasteData, setPasteData] = useState('');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState('paste');

  useEffect(() => {
    fetchData();
    fetchExistingEntries();
  }, [weekStartDate]);

  const fetchData = async () => {
    try {
      const [ambassadorsData, bottlesData] = await Promise.all([
        getAmbassadors(),
        getBottles()
      ]);
      setAmbassadors(ambassadorsData.filter(a => a.active));
      setBottles(bottlesData);
    } catch (error) {
      toast.error('Failed to load data');
      console.error(error);
    }
  };

  const fetchExistingEntries = async () => {
    try {
      const data = await getSalesEntries(weekStartDate);
      setEntries(data);
    } catch (error) {
      console.error('Failed to load existing entries:', error);
    }
  };

  const handlePasteSubmit = async (e) => {
    e.preventDefault();
    if (!pasteData.trim()) {
      toast.error('Please paste data to import');
      return;
    }

    setLoading(true);
    try {
      const lines = pasteData.trim().split('\n');
      const parsedEntries = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const parts = line.split('\t');
        if (parts.length < 3) continue;

        const ambassadorName = parts[0].trim();
        const bottleName = parts[1].trim();
        const quantity = parseInt(parts[2]);
        const price = parts[3] ? parseFloat(parts[3]) : null;

        const ambassador = ambassadors.find(a => 
          a.name.toLowerCase().includes(ambassadorName.toLowerCase())
        );
        const bottle = bottles.find(b => 
          b.bottle_name.toLowerCase().includes(bottleName.toLowerCase())
        );

        if (!ambassador) {
          toast.error(`Ambassador not found: ${ambassadorName}`);
          continue;
        }
        if (!bottle) {
          toast.error(`Bottle not found: ${bottleName}`);
          continue;
        }
        if (isNaN(quantity) || quantity < 1) {
          toast.error(`Invalid quantity for ${ambassadorName}: ${parts[2]}`);
          continue;
        }

        parsedEntries.push({
          week_start_date: weekStartDate,
          ambassador_id: ambassador.ambassador_id,
          bottle_id: bottle.bottle_id,
          bottle_name: bottle.bottle_name,
          quantity: quantity,
          unit_price_zar: price || bottle.default_price_zar,
          notes: ''
        });
      }

      if (parsedEntries.length === 0) {
        toast.error('No valid entries found');
        setLoading(false);
        return;
      }

      await createBulkSalesEntries(parsedEntries);
      toast.success(`Successfully added ${parsedEntries.length} entries!`);
      setPasteData('');
      fetchExistingEntries();
    } catch (error) {
      toast.error('Failed to import data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEntry = async (entryId) => {
    if (!window.confirm('Are you sure you want to delete this entry?')) return;

    try {
      await deleteSalesEntry(entryId);
      toast.success('Entry deleted');
      fetchExistingEntries();
    } catch (error) {
      toast.error('Failed to delete entry');
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen p-8" data-testid="data-input-page">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="data-input-title">
          Data Input
        </h1>
        <p className="text-muted-foreground">Add weekly sales entries</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Form */}
        <div className="lg:col-span-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card p-6 rounded-lg border border-white/5"
            data-testid="data-input-form"
          >
            {/* Week Selector */}
            <div className="mb-6">
              <Label>Week Starting</Label>
              <Select value={weekStartDate} onValueChange={setWeekStartDate}>
                <SelectTrigger className="w-full bg-background border-white/10 mt-2" data-testid="week-input-selector">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 8 }, (_, i) => {
                    const date = new Date();
                    date.setDate(date.getDate() - (i * 7));
                    const monday = getMondayOfWeek(date);
                    return (
                      <SelectItem key={monday} value={monday}>
                        Week of {new Date(monday).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Paste Area */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">Paste from Spreadsheet</h3>
                <Upload className="text-primary" size={20} />
              </div>
              
              <form onSubmit={handlePasteSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="paste-data">Paste Data (Tab-separated)</Label>
                  <Textarea
                    id="paste-data"
                    data-testid="paste-textarea"
                    value={pasteData}
                    onChange={(e) => setPasteData(e.target.value)}
                    placeholder="Ambassador Name\tBottle Name\tQuantity\t[Optional: Price]\n\nExample:\nThabo\tMoet\t2\t1200\nNaledi\tGrey Goose\t3\n\nPaste your data here (from Excel/Google Sheets)"
                    rows={10}
                    className="font-mono text-sm bg-background border-white/10"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    Format: Ambassador Name, Bottle Name, Quantity, [Optional: Price]
                  </p>
                </div>

                <Button 
                  type="submit" 
                  data-testid="submit-bulk-data-button"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={loading}
                >
                  {loading ? 'Processing...' : 'Import Data'}
                </Button>
              </form>
            </div>
          </motion.div>
        </div>

        {/* Instructions & Current Entries */}
        <div className="space-y-6">
          {/* Instructions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-card p-6 rounded-lg border border-white/5"
          >
            <h3 className="text-lg font-semibold text-foreground mb-4">Instructions</h3>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">Step 1:</strong> Copy data from your spreadsheet
              </p>
              <p>
                <strong className="text-foreground">Step 2:</strong> Paste into the text area
              </p>
              <p>
                <strong className="text-foreground">Step 3:</strong> Click Import Data
              </p>
              <div className="mt-4 p-3 bg-background/50 rounded">
                <p className="text-xs font-semibold mb-1">Available Ambassadors:</p>
                <ul className="text-xs space-y-1">
                  {ambassadors.slice(0, 5).map(a => (
                    <li key={a.ambassador_id}>• {a.name}</li>
                  ))}
                  {ambassadors.length > 5 && <li>• ... and {ambassadors.length - 5} more</li>}
                </ul>
              </div>
            </div>
          </motion.div>

          {/* Current Week Entries */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-card p-6 rounded-lg border border-white/5"
            data-testid="current-entries"
          >
            <h3 className="text-lg font-semibold text-foreground mb-4">
              Entries for Selected Week ({entries.length})
            </h3>
            {entries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No entries for this week yet</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {entries.slice(0, 10).map(entry => {
                  const ambassador = ambassadors.find(a => a.ambassador_id === entry.ambassador_id);
                  return (
                    <div 
                      key={entry.entry_id}
                      className="flex items-center justify-between p-3 bg-background/50 rounded text-sm"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-foreground">
                          {ambassador?.name || 'Unknown'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {entry.bottle_name} x{entry.quantity}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteEntry(entry.entry_id)}
                        data-testid={`delete-entry-${entry.entry_id}`}
                        className="text-destructive hover:text-destructive/80 p-2"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
                {entries.length > 10 && (
                  <p className="text-xs text-muted-foreground text-center pt-2">
                    ... and {entries.length - 10} more entries
                  </p>
                )}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default DataInput;