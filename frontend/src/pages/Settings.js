import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Edit, Trash2, Save, Calendar } from 'lucide-react';
import { 
  getAmbassadors, 
  createAmbassador, 
  updateAmbassador, 
  deleteAmbassador,
  getBottles,
  createBottle,
  updateBottle,
  deleteBottle,
  getSchedules,
  createBulkSchedules
} from '../utils/api';
import { getMondayOfWeek } from '../utils/dates';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import BulkScheduleImport from '../components/BulkScheduleImport';

const Settings = () => {
  const [ambassadors, setAmbassadors] = useState([]);
  const [bottles, setBottles] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [selectedWeekForSchedule, setSelectedWeekForSchedule] = useState(getMondayOfWeek());
  const [loading, setLoading] = useState(true);
  const [editingAmbassador, setEditingAmbassador] = useState(null);
  const [editingBottle, setEditingBottle] = useState(null);
  const [showAmbassadorDialog, setShowAmbassadorDialog] = useState(false);
  const [showBottleDialog, setShowBottleDialog] = useState(false);
  const [scheduleShifts, setScheduleShifts] = useState({});

  const [ambassadorForm, setAmbassadorForm] = useState({
    name: '',
    role: 'Promoter',
    target_bottles_weekly: 50,
    target_value_weekly: 45000
  });

  const [bottleForm, setBottleForm] = useState({
    bottle_name: '',
    category: 'Champagne',
    default_price_zar: 1000
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedWeekForSchedule) {
      fetchSchedules();
    }
  }, [selectedWeekForSchedule]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ambassadorsData, bottlesData] = await Promise.all([
        getAmbassadors(),
        getBottles()
      ]);
      setAmbassadors(ambassadorsData);
      setBottles(bottlesData);
    } catch (error) {
      toast.error('Failed to load settings');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSchedules = async () => {
    try {
      const data = await getSchedules(selectedWeekForSchedule);
      setSchedules(data);
      
      // Initialize schedule shifts
      const shifts = {};
      data.forEach(schedule => {
        shifts[schedule.ambassador_id] = schedule.shifts_scheduled;
      });
      setScheduleShifts(shifts);
    } catch (error) {
      console.error('Failed to load schedules:', error);
    }
  };

  const handleSaveAmbassador = async (e) => {
    e.preventDefault();
    try {
      if (editingAmbassador) {
        await updateAmbassador(editingAmbassador.ambassador_id, ambassadorForm);
        toast.success('Ambassador updated');
      } else {
        await createAmbassador(ambassadorForm);
        toast.success('Ambassador created');
      }
      setShowAmbassadorDialog(false);
      setEditingAmbassador(null);
      setAmbassadorForm({ name: '', role: 'Promoter', target_bottles_weekly: 50, target_value_weekly: 45000 });
      fetchData();
    } catch (error) {
      toast.error('Failed to save ambassador');
      console.error(error);
    }
  };

  const handleDeleteAmbassador = async (ambassadorId) => {
    if (!window.confirm('Are you sure you want to delete this ambassador?')) return;
    try {
      await deleteAmbassador(ambassadorId);
      toast.success('Ambassador deleted');
      fetchData();
    } catch (error) {
      toast.error('Failed to delete ambassador');
      console.error(error);
    }
  };

  const handleSaveBottle = async (e) => {
    e.preventDefault();
    try {
      if (editingBottle) {
        await updateBottle(editingBottle.bottle_id, bottleForm);
        toast.success('Bottle updated');
      } else {
        await createBottle(bottleForm);
        toast.success('Bottle created');
      }
      setShowBottleDialog(false);
      setEditingBottle(null);
      setBottleForm({ bottle_name: '', category: 'Champagne', default_price_zar: 1000 });
      fetchData();
    } catch (error) {
      toast.error('Failed to save bottle');
      console.error(error);
    }
  };

  const handleDeleteBottle = async (bottleId) => {
    if (!window.confirm('Are you sure you want to delete this bottle?')) return;
    try {
      await deleteBottle(bottleId);
      toast.success('Bottle deleted');
      fetchData();
    } catch (error) {
      toast.error('Failed to delete bottle');
      console.error(error);
    }
  };

  const openAmbassadorDialog = (ambassador = null) => {
    if (ambassador) {
      setEditingAmbassador(ambassador);
      setAmbassadorForm({
        name: ambassador.name,
        role: ambassador.role,
        target_bottles_weekly: ambassador.target_bottles_weekly,
        target_value_weekly: ambassador.target_value_weekly
      });
    } else {
      setEditingAmbassador(null);
      setAmbassadorForm({ name: '', role: 'Promoter', target_bottles_weekly: 50, target_value_weekly: 45000 });
    }
    setShowAmbassadorDialog(true);
  };

  const openBottleDialog = (bottle = null) => {
    if (bottle) {
      setEditingBottle(bottle);
      setBottleForm({
        bottle_name: bottle.bottle_name,
        category: bottle.category,
        default_price_zar: bottle.default_price_zar
      });
    } else {
      setEditingBottle(null);
      setBottleForm({ bottle_name: '', category: 'Champagne', default_price_zar: 1000 });
    }
    setShowBottleDialog(true);
  };

  const handleScheduleChange = (ambassadorId, shifts) => {
    setScheduleShifts(prev => ({
      ...prev,
      [ambassadorId]: shifts
    }));
  };

  const handleSaveSchedules = async () => {
    try {
      const schedulesToSave = Object.entries(scheduleShifts)
        .filter(([_, shifts]) => shifts > 0)
        .map(([ambassadorId, shifts]) => ({
          week_start_date: selectedWeekForSchedule,
          ambassador_id: ambassadorId,
          shifts_scheduled: parseInt(shifts)
        }));

      if (schedulesToSave.length === 0) {
        toast.error('Please set at least one shift');
        return;
      }

      await createBulkSchedules(schedulesToSave);
      toast.success('Schedules saved successfully!');
      fetchSchedules();
    } catch (error) {
      toast.error('Failed to save schedules');
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen p-8" data-testid="settings-page">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-outfit font-bold text-foreground mb-2" data-testid="settings-title">
          Settings
        </h1>
        <p className="text-muted-foreground">Manage ambassadors and bottles</p>
      </div>

      <Tabs defaultValue="ambassadors" className="space-y-6">
        <TabsList className="bg-card border border-white/5">
          <TabsTrigger value="ambassadors" data-testid="ambassadors-tab">Ambassadors</TabsTrigger>
          <TabsTrigger value="bottles" data-testid="bottles-tab">Bottles</TabsTrigger>
          <TabsTrigger value="schedules" data-testid="schedules-tab">Schedules</TabsTrigger>
        </TabsList>

        {/* Ambassadors Tab */}
        <TabsContent value="ambassadors">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card p-6 rounded-lg border border-white/5"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-foreground">Manage Ambassadors</h2>
              <Dialog open={showAmbassadorDialog} onOpenChange={setShowAmbassadorDialog}>
                <DialogTrigger asChild>
                  <Button 
                    onClick={() => openAmbassadorDialog()}
                    data-testid="add-ambassador-button"
                    className="bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus size={16} className="mr-2" />
                    Add Ambassador
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10">
                  <DialogHeader>
                    <DialogTitle className="text-foreground">
                      {editingAmbassador ? 'Edit Ambassador' : 'Add Ambassador'}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSaveAmbassador} className="space-y-4">
                    <div>
                      <Label htmlFor="amb-name">Name</Label>
                      <Input
                        id="amb-name"
                        data-testid="ambassador-name-input"
                        value={ambassadorForm.name}
                        onChange={(e) => setAmbassadorForm({ ...ambassadorForm, name: e.target.value })}
                        required
                        className="bg-background border-white/10"
                      />
                    </div>
                    <div>
                      <Label htmlFor="amb-role">Role</Label>
                      <Select 
                        value={ambassadorForm.role} 
                        onValueChange={(value) => setAmbassadorForm({ ...ambassadorForm, role: value })}
                      >
                        <SelectTrigger className="bg-background border-white/10" data-testid="ambassador-role-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Promoter">Promoter</SelectItem>
                          <SelectItem value="Host">Host</SelectItem>
                          <SelectItem value="Influencer">Influencer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="amb-bottles">Weekly Bottles Target</Label>
                      <Input
                        id="amb-bottles"
                        data-testid="ambassador-bottles-input"
                        type="number"
                        value={ambassadorForm.target_bottles_weekly}
                        onChange={(e) => setAmbassadorForm({ ...ambassadorForm, target_bottles_weekly: parseInt(e.target.value) })}
                        required
                        className="bg-background border-white/10"
                      />
                    </div>
                    <div>
                      <Label htmlFor="amb-value">Weekly Value Target (ZAR)</Label>
                      <Input
                        id="amb-value"
                        data-testid="ambassador-value-input"
                        type="number"
                        value={ambassadorForm.target_value_weekly}
                        onChange={(e) => setAmbassadorForm({ ...ambassadorForm, target_value_weekly: parseFloat(e.target.value) })}
                        required
                        className="bg-background border-white/10"
                      />
                    </div>
                    <Button type="submit" data-testid="save-ambassador-button" className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                      <Save size={16} className="mr-2" />
                      Save Ambassador
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-white/5">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Name</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Role</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">Bottles Target</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">Value Target</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-foreground">Status</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                        Loading...
                      </td>
                    </tr>
                  ) : ambassadors.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-muted-foreground">
                        No ambassadors found
                      </td>
                    </tr>
                  ) : (
                    ambassadors.map((ambassador) => (
                      <tr key={ambassador.ambassador_id} data-testid={`ambassador-row-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`} className="hover:bg-background/50">
                        <td className="px-4 py-3 text-foreground">{ambassador.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{ambassador.role}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{ambassador.target_bottles_weekly}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">R {ambassador.target_value_weekly.toLocaleString()}</td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs ${
                            ambassador.active ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'
                          }`}>
                            {ambassador.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openAmbassadorDialog(ambassador)}
                              data-testid={`edit-ambassador-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
                              className="p-2 hover:bg-background rounded text-primary"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteAmbassador(ambassador.ambassador_id)}
                              data-testid={`delete-ambassador-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
                              className="p-2 hover:bg-background rounded text-destructive"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </TabsContent>

        {/* Bottles Tab */}
        <TabsContent value="bottles">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card p-6 rounded-lg border border-white/5"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-foreground">Manage Bottles</h2>
              <Dialog open={showBottleDialog} onOpenChange={setShowBottleDialog}>
                <DialogTrigger asChild>
                  <Button 
                    onClick={() => openBottleDialog()}
                    data-testid="add-bottle-button"
                    className="bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus size={16} className="mr-2" />
                    Add Bottle
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10">
                  <DialogHeader>
                    <DialogTitle className="text-foreground">
                      {editingBottle ? 'Edit Bottle' : 'Add Bottle'}
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleSaveBottle} className="space-y-4">
                    <div>
                      <Label htmlFor="bottle-name">Bottle Name</Label>
                      <Input
                        id="bottle-name"
                        data-testid="bottle-name-input"
                        value={bottleForm.bottle_name}
                        onChange={(e) => setBottleForm({ ...bottleForm, bottle_name: e.target.value })}
                        required
                        className="bg-background border-white/10"
                      />
                    </div>
                    <div>
                      <Label htmlFor="bottle-category">Category</Label>
                      <Select 
                        value={bottleForm.category} 
                        onValueChange={(value) => setBottleForm({ ...bottleForm, category: value })}
                      >
                        <SelectTrigger className="bg-background border-white/10" data-testid="bottle-category-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Champagne">Champagne</SelectItem>
                          <SelectItem value="Tequila">Tequila</SelectItem>
                          <SelectItem value="Whiskey">Whiskey</SelectItem>
                          <SelectItem value="Vodka">Vodka</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="bottle-price">Default Price (ZAR)</Label>
                      <Input
                        id="bottle-price"
                        data-testid="bottle-price-input"
                        type="number"
                        step="0.01"
                        value={bottleForm.default_price_zar}
                        onChange={(e) => setBottleForm({ ...bottleForm, default_price_zar: parseFloat(e.target.value) })}
                        required
                        className="bg-background border-white/10"
                      />
                    </div>
                    <Button type="submit" data-testid="save-bottle-button" className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                      <Save size={16} className="mr-2" />
                      Save Bottle
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-white/5">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Bottle Name</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Category</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">Default Price</th>
                    <th className="px-4 py-3 text-right text-sm font-semibold text-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {loading ? (
                    <tr>
                      <td colSpan="4" className="px-4 py-8 text-center text-muted-foreground">
                        Loading...
                      </td>
                    </tr>
                  ) : bottles.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-4 py-8 text-center text-muted-foreground">
                        No bottles found
                      </td>
                    </tr>
                  ) : (
                    bottles.map((bottle) => (
                      <tr key={bottle.bottle_id} data-testid={`bottle-row-${bottle.bottle_name.replace(/\s/g, '-').toLowerCase()}`} className="hover:bg-background/50">
                        <td className="px-4 py-3 text-foreground">{bottle.bottle_name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{bottle.category}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">R {bottle.default_price_zar.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => openBottleDialog(bottle)}
                              data-testid={`edit-bottle-${bottle.bottle_name.replace(/\s/g, '-').toLowerCase()}`}
                              className="p-2 hover:bg-background rounded text-primary"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteBottle(bottle.bottle_id)}
                              data-testid={`delete-bottle-${bottle.bottle_name.replace(/\s/g, '-').toLowerCase()}`}
                              className="p-2 hover:bg-background rounded text-destructive"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        </TabsContent>

        {/* Schedules Tab */}
        <TabsContent value="schedules">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-card p-6 rounded-lg border border-white/5"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-semibold text-foreground">Manage Weekly Schedules</h2>
              <div className="flex items-center gap-4">
                <BulkScheduleImport 
                  ambassadors={ambassadors}
                  onSuccess={fetchSchedules}
                />
                <Select value={selectedWeekForSchedule} onValueChange={setSelectedWeekForSchedule}>
                  <SelectTrigger className="w-64 bg-background border-white/10" data-testid="schedule-week-selector">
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
                <Button 
                  onClick={handleSaveSchedules}
                  data-testid="save-schedules-button"
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Save size={16} className="mr-2" />
                  Save Schedules
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground mb-4">
                Set the number of shifts scheduled for each ambassador this week. Set to 0 or leave empty for unscheduled.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {loading ? (
                  <p className="text-muted-foreground">Loading...</p>
                ) : ambassadors.length === 0 ? (
                  <p className="text-muted-foreground">No ambassadors found</p>
                ) : (
                  ambassadors.filter(a => a.active).map((ambassador) => (
                    <div 
                      key={ambassador.ambassador_id}
                      data-testid={`schedule-row-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
                      className="bg-background p-4 rounded-lg border border-white/5 flex items-center justify-between"
                    >
                      <div className="flex-1">
                        <p className="font-medium text-foreground">{ambassador.name}</p>
                        <p className="text-xs text-muted-foreground">{ambassador.role}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar size={16} className="text-muted-foreground" />
                        <Input
                          type="number"
                          min="0"
                          max="7"
                          data-testid={`shifts-input-${ambassador.name.replace(/\s/g, '-').toLowerCase()}`}
                          value={scheduleShifts[ambassador.ambassador_id] || 0}
                          onChange={(e) => handleScheduleChange(ambassador.ambassador_id, parseInt(e.target.value) || 0)}
                          className="w-20 bg-card border-white/10 text-center"
                          placeholder="0"
                        />
                        <span className="text-sm text-muted-foreground">shifts</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Settings;