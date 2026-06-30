/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { 
  Truck, 
  MapPin, 
  RotateCcw, 
  DollarSign, 
  Info, 
  Layers, 
  Plus, 
  Minus, 
  Star, 
  CheckCircle, 
  AlertCircle,
  HelpCircle,
  Navigation,
  Compass
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { solveVRP, Customer, Depot, calculateDistance } from './utils/vrpSolver';

// Fixed Sample Data as defined in the assignment
const INITIAL_DEPOT: Depot = {
  name: "Lamar University Warehouse",
  location: "Beaumont, TX",
  x: 50,
  y: 50
};

const INITIAL_CUSTOMERS: Customer[] = [
  { id: 1, name: "Walmart", location: "Dowlen Road", x: 20, y: 75, demand: 20, priority: 'Normal' },
  { id: 2, name: "H-E-B", location: "College Street", x: 75, y: 65, demand: 25, priority: 'High' },
  { id: 3, name: "McDonald's", location: "MLK Parkway", x: 35, y: 20, demand: 15, priority: 'Normal' },
  { id: 4, name: "Burger King", location: "Port Arthur", x: 90, y: 25, demand: 30, priority: 'High' },
  { id: 5, name: "Chipotle", location: "Nederland", x: 65, y: 90, demand: 20, priority: 'Normal' }
];

const VEHICLE_THEMES = [
  { 
    id: 1, 
    name: 'Vehicle A',
    stroke: '#3b82f6', // blue
    bg: 'bg-blue-500/10', 
    text: 'text-blue-600', 
    border: 'border-blue-500', 
    badge: 'bg-blue-100 text-blue-800' 
  },
  { 
    id: 2, 
    name: 'Vehicle B',
    stroke: '#10b981', // emerald
    bg: 'bg-emerald-500/10', 
    text: 'text-emerald-600', 
    border: 'border-emerald-500', 
    badge: 'bg-emerald-100 text-emerald-800' 
  },
  { 
    id: 3, 
    name: 'Vehicle C',
    stroke: '#8b5cf6', // violet
    bg: 'bg-violet-500/10', 
    text: 'text-violet-600', 
    border: 'border-violet-500', 
    badge: 'bg-violet-100 text-violet-800' 
  },
  { 
    id: 4, 
    name: 'Vehicle D',
    stroke: '#f59e0b', // amber
    bg: 'bg-amber-500/10', 
    text: 'text-amber-600', 
    border: 'border-amber-500', 
    badge: 'bg-amber-100 text-amber-800' 
  },
];

export default function App() {
  // --- STATE VARIABLES ---
  const [numVehicles, setNumVehicles] = useState<number>(3);
  const [vehicleCapacity, setVehicleCapacity] = useState<number>(80);
  const [costPerMile, setCostPerMile] = useState<number>(3);
  const [objectiveMode, setObjectiveMode] = useState<'distance' | 'cost' | 'balanced'>('balanced');
  
  // Track state of customer demand & priority dynamically
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);

  // --- ACTIONS ---
  const handleIncreaseDemand = (id: number) => {
    setCustomers(prev => prev.map(c => {
      if (c.id === id) {
        // Upper bound safety check (e.g. 150 max demand)
        const nextDemand = Math.min(150, c.demand + 5);
        return { ...c, demand: nextDemand };
      }
      return c;
    }));
  };

  const handleDecreaseDemand = (id: number) => {
    setCustomers(prev => prev.map(c => {
      if (c.id === id) {
        // Lower bound demand safety check (cannot be negative or 0 demand is possible but keep min 5 for routing)
        const nextDemand = Math.max(5, c.demand - 5);
        return { ...c, demand: nextDemand };
      }
      return c;
    }));
  };

  const handleTogglePriority = (id: number) => {
    setCustomers(prev => prev.map(c => {
      if (c.id === id) {
        return { ...c, priority: c.priority === 'High' ? 'Normal' : 'High' };
      }
      return c;
    }));
  };

  const handleReset = () => {
    setNumVehicles(3);
    setVehicleCapacity(80);
    setCostPerMile(3);
    setObjectiveMode('balanced');
    setCustomers(INITIAL_CUSTOMERS.map(c => ({ ...c })));
  };

  // --- REAL-TIME CALCULATION ENGINE ---
  // We solve for all 3 objective modes on every render to display side-by-side comparison table instantly!
  const distanceResult = useMemo(() => {
    return solveVRP(INITIAL_DEPOT, customers, numVehicles, vehicleCapacity, costPerMile, 'distance');
  }, [customers, numVehicles, vehicleCapacity, costPerMile]);

  const costResult = useMemo(() => {
    return solveVRP(INITIAL_DEPOT, customers, numVehicles, vehicleCapacity, costPerMile, 'cost');
  }, [customers, numVehicles, vehicleCapacity, costPerMile]);

  const balancedResult = useMemo(() => {
    return solveVRP(INITIAL_DEPOT, customers, numVehicles, vehicleCapacity, costPerMile, 'balanced');
  }, [customers, numVehicles, vehicleCapacity, costPerMile]);

  // Determine current active result to show in primary dashboard & map
  const activeResult = useMemo(() => {
    switch (objectiveMode) {
      case 'distance': return distanceResult;
      case 'cost': return costResult;
      case 'balanced': return balancedResult;
    }
  }, [objectiveMode, distanceResult, costResult, balancedResult]);

  // Calculate average capacity used for active vehicles
  const averageCapacityPercentage = useMemo(() => {
    const activeRoutes = activeResult.routes.filter(r => r.route.length > 0);
    if (activeRoutes.length === 0) return 0;
    const sumPercentage = activeRoutes.reduce((sum, r) => sum + (r.load / vehicleCapacity) * 100, 0);
    return Math.round(sumPercentage / activeRoutes.length);
  }, [activeResult, vehicleCapacity]);

  // Convert client coordinate Y-axis to SVG coordinates (inverting Y so 0 is bottom and 100 is top)
  const toSvgX = (x: number) => x;
  const toSvgY = (y: number) => 100 - y;

  return (
    <div id="vrp-app" className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased pb-12">
      {/* HEADER SECTION */}
      <header className="bg-white border-b border-slate-200 py-5 px-6 shadow-xs sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-indigo-600 text-white rounded-lg">
                <Compass className="w-6 h-6" />
              </span>
              <h1 className="text-2xl font-bold text-slate-950 tracking-tight">
                Smart Vehicle Routing Optimizer
              </h1>
            </div>
            <p className="text-slate-500 text-xs mt-1 md:ml-9">
              Interactive demonstration of the Multi-Objective Vehicle Routing Problem (VRP) • Lamar University Operations Research
            </p>
          </div>
          
          <button
            id="reset-btn"
            onClick={handleReset}
            className="flex items-center gap-2 text-xs font-semibold px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors cursor-pointer self-stretch md:self-auto justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </header>

      {/* CORE WRAPPER GRID */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        
        {/* TOP DEMO GUIDE */}
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-6 shadow-xs">
          <div className="flex items-start gap-3">
            <span className="p-1 bg-indigo-100 text-indigo-700 rounded-md mt-0.5">
              <Info className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-indigo-950">VRP Demonstration Guide</h2>
              <p className="text-xs text-indigo-800/90 mt-1">
                This simulator solves the vehicle routing problem instantly on the client as inputs change. Try these 6 interactive triggers:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-xs">
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">1. Capacity Drops:</span> Drag Capacity down to <span className="underline font-semibold">50</span>. Watch customer nodes turn <span className="text-rose-600 font-bold">Unassigned (Gray)</span> as demand exceeds limits.
                </div>
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">2. Fleet Squeezes:</span> Reduce Vehicles to <span className="underline font-semibold">1</span>. See the solver combine multiple branches into a single long tour.
                </div>
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">3. Cost Sensitivity:</span> Bump Cost/Mile to <span className="underline font-semibold">$5</span>. The Total Cost card updates immediately on recalculation.
                </div>
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">4. Load Fluctuations:</span> Increase Walmart's demand. Observe vehicle load percentages change in the dashboard.
                </div>
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">5. Priority Shifts:</span> Toggle Burger King priority. In <span className="font-semibold">Balanced mode</span>, high-priority stops are placed earlier in routes.
                </div>
                <div className="bg-white/80 p-2 rounded border border-indigo-100/50">
                  <span className="font-bold text-indigo-900">6. Compare Objectives:</span> Toggle radio buttons to see how routing routes trade off distance vs. fleet size.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 COLUMN / GRID SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* COLUMN 1: CONTROL PANEL (4 Cols) */}
          <section className="lg:col-span-4 flex flex-col gap-6" id="control-panel">
            
            {/* GLOBAL SLIDERS */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-bold text-slate-950 border-b border-slate-100 pb-2 mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-500" />
                VRP Global Controls
              </h3>
              
              {/* SLIDER 1: Number of Vehicles */}
              <div className="mb-5">
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="num-vehicles" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-indigo-500" />
                    Available Fleet size
                  </label>
                  <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                    {numVehicles} {numVehicles === 1 ? 'Vehicle' : 'Vehicles'}
                  </span>
                </div>
                <input
                  type="range"
                  id="num-vehicles"
                  min="1"
                  max="4"
                  step="1"
                  value={numVehicles}
                  onChange={(e) => setNumVehicles(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>1 Vehicle</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4 Vehicles</span>
                </div>
              </div>

              {/* SLIDER 2: Vehicle Capacity */}
              <div className="mb-5">
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="vehicle-capacity" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-500" />
                    Max Vehicle Capacity
                  </label>
                  <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                    {vehicleCapacity} Units
                  </span>
                </div>
                <input
                  type="range"
                  id="vehicle-capacity"
                  min="40"
                  max="120"
                  step="5"
                  value={vehicleCapacity}
                  onChange={(e) => setVehicleCapacity(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>40 units</span>
                  <span>80</span>
                  <span>120 units</span>
                </div>
              </div>

              {/* SLIDER 3: Cost per Mile */}
              <div className="mb-5">
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="cost-per-mile" className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-indigo-500" />
                    Travel Cost (per Mile)
                  </label>
                  <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                    ${costPerMile}.00 / mi
                  </span>
                </div>
                <input
                  type="range"
                  id="cost-per-mile"
                  min="1"
                  max="5"
                  step="1"
                  value={costPerMile}
                  onChange={(e) => setCostPerMile(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                  <span>$1 / mile</span>
                  <span>$3</span>
                  <span>$5 / mile</span>
                </div>
              </div>

              {/* OBJECTIVE RADIO BUTTONS */}
              <div className="border-t border-slate-100 pt-4 mt-2">
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Optimization Objective Mode
                </span>
                <div className="grid grid-cols-1 gap-2">
                  
                  <label className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                    objectiveMode === 'distance' 
                      ? 'border-indigo-600 bg-indigo-50/40 text-indigo-950 font-semibold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}>
                    <input 
                      type="radio" 
                      name="objective" 
                      value="distance" 
                      checked={objectiveMode === 'distance'}
                      onChange={() => setObjectiveMode('distance')}
                      className="accent-indigo-600 h-3.5 w-3.5 cursor-pointer"
                    />
                    <div>
                      <span className="block">1. Minimize Distance</span>
                      <span className="block text-[10px] font-normal text-slate-400 mt-0.5">Greedy search based on pure routing proximity.</span>
                    </div>
                  </label>

                  <label className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                    objectiveMode === 'cost' 
                      ? 'border-indigo-600 bg-indigo-50/40 text-indigo-950 font-semibold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}>
                    <input 
                      type="radio" 
                      name="objective" 
                      value="cost" 
                      checked={objectiveMode === 'cost'}
                      onChange={() => setObjectiveMode('cost')}
                      className="accent-indigo-600 h-3.5 w-3.5 cursor-pointer"
                    />
                    <div>
                      <span className="block">2. Minimize Cost</span>
                      <span className="block text-[10px] font-normal text-slate-400 mt-0.5">Bin-pack demand tightly to use fewer vehicles.</span>
                    </div>
                  </label>

                  <label className={`flex items-center gap-3 p-2.5 rounded-lg border text-xs cursor-pointer transition-all ${
                    objectiveMode === 'balanced' 
                      ? 'border-indigo-600 bg-indigo-50/40 text-indigo-950 font-semibold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                  }`}>
                    <input 
                      type="radio" 
                      name="objective" 
                      value="balanced" 
                      checked={objectiveMode === 'balanced'}
                      onChange={() => setObjectiveMode('balanced')}
                      className="accent-indigo-600 h-3.5 w-3.5 cursor-pointer"
                    />
                    <div>
                      <span className="block">3. Balanced (Multi-Objective)</span>
                      <span className="block text-[10px] font-normal text-slate-400 mt-0.5">Considers distance, cost, capacity, and prioritizes High priority.</span>
                    </div>
                  </label>

                </div>
              </div>
            </div>

            {/* CUSTOMER ADJUSTMENT PANEL */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-bold text-slate-950 border-b border-slate-100 pb-2 mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-500" />
                  Customer Demand &amp; Priority
                </span>
                <span className="text-[10px] font-medium text-slate-400">5 Locations</span>
              </h3>

              <div className="flex flex-col gap-3">
                {customers.map((c) => {
                  const isUnassigned = activeResult.unassignedCustomers.some(uc => uc.id === c.id);
                  return (
                    <div 
                      key={c.id} 
                      id={`customer-control-${c.id}`}
                      className={`p-3 rounded-lg border transition-all ${
                        isUnassigned 
                          ? 'bg-rose-50/30 border-rose-200 shadow-xs' 
                          : 'bg-slate-50/50 border-slate-200/80'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            {c.name}
                            {c.priority === 'High' && (
                              <span className="bg-amber-100 text-amber-800 text-[9px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-0.5 border border-amber-200">
                                <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                High
                              </span>
                            )}
                          </h4>
                          <span className="text-[10px] text-slate-400 block">{c.location} • ({c.x}, {c.y})</span>
                        </div>
                        
                        {/* UNASSIGNED WARNING */}
                        {isUnassigned && (
                          <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded flex items-center gap-1 border border-rose-200 animate-pulse">
                            <AlertCircle className="w-3 h-3" />
                            Unassigned
                          </span>
                        )}
                      </div>

                      {/* CONTROLS */}
                      <div className="flex items-center justify-between mt-3 gap-2">
                        {/* Demand Button Group */}
                        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-0.5 shadow-xs">
                          <button
                            id={`minus-demand-${c.id}`}
                            onClick={() => handleDecreaseDemand(c.id)}
                            disabled={c.demand <= 5}
                            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                            title="Decrease demand by 5"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          
                          <span className="text-xs font-extrabold text-slate-800 w-16 text-center">
                            {c.demand} <span className="text-[9px] font-normal text-slate-400">units</span>
                          </span>

                          <button
                            id={`plus-demand-${c.id}`}
                            onClick={() => handleIncreaseDemand(c.id)}
                            disabled={c.demand >= 150}
                            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                            title="Increase demand by 5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Priority Toggle */}
                        <button
                          id={`toggle-priority-${c.id}`}
                          onClick={() => handleTogglePriority(c.id)}
                          className={`text-[10px] font-bold px-2.5 py-1.5 rounded-md border transition-all cursor-pointer flex items-center gap-1 ${
                            c.priority === 'High'
                              ? 'bg-amber-500 border-amber-600 text-white shadow-xs hover:bg-amber-600'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800'
                          }`}
                        >
                          <Star className={`w-3 h-3 ${c.priority === 'High' ? 'fill-white text-white' : 'text-slate-400'}`} />
                          Priority: {c.priority}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </section>

          {/* COLUMN 2 & 3: MAP AND RESULTS (8 Cols) */}
          <section className="lg:col-span-8 flex flex-col gap-6">
            
            {/* REAL-TIME DASHBOARD NUMBERS */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3" id="live-dashboard">
              
              {/* CARD 1: Total Distance */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Distance</span>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {activeResult.totalDistance}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">mi</span>
                </div>
                <div className="text-[9px] text-indigo-600 font-semibold mt-1 flex items-center gap-1">
                  <Navigation className="w-2.5 h-2.5 rotate-45" />
                  Euclidean path sum
                </div>
              </div>

              {/* CARD 2: Total Cost */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Cost</span>
                <div className="mt-2 flex items-baseline gap-0.5">
                  <span className="text-xs text-slate-500 font-semibold">$</span>
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {activeResult.totalCost.toFixed(1)}
                  </span>
                </div>
                <span className="text-[9px] text-slate-400 block mt-1 leading-tight">
                  dist × ${costPerMile} + {activeResult.vehiclesUsedCount} × $20
                </span>
              </div>

              {/* CARD 3: Vehicles Used */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Vehicles Used</span>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-indigo-600 tracking-tight">
                    {activeResult.vehiclesUsedCount}
                  </span>
                  <span className="text-xs text-slate-400">/ {numVehicles}</span>
                </div>
                <div className="text-[9px] text-slate-400 mt-1">
                  Active in fleet
                </div>
              </div>

              {/* CARD 4: Customers Served */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Served</span>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-emerald-600 tracking-tight">
                    {activeResult.customersServedCount}
                  </span>
                  <span className="text-xs text-slate-400">/ 5</span>
                </div>
                <div className="text-[9px] text-emerald-600 font-medium mt-1 flex items-center gap-0.5">
                  <CheckCircle className="w-2.5 h-2.5" />
                  Demand satisfied
                </div>
              </div>

              {/* CARD 5: Unassigned */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Unassigned</span>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className={`text-2xl font-extrabold tracking-tight ${
                    activeResult.unassignedCustomers.length > 0 ? 'text-rose-600' : 'text-slate-400'
                  }`}>
                    {activeResult.unassignedCustomers.length}
                  </span>
                </div>
                <div className={`text-[9px] font-semibold mt-1 leading-tight ${
                  activeResult.unassignedCustomers.length > 0 ? 'text-rose-500 animate-pulse' : 'text-slate-400'
                }`}>
                  {activeResult.unassignedCustomers.length > 0 
                    ? 'Exceeds capacity limits!' 
                    : 'Fully optimized'}
                </div>
              </div>

              {/* CARD 6: Avg Capacity Used */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avg Fleet load</span>
                <div className="mt-2 flex items-baseline gap-0.5">
                  <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    {averageCapacityPercentage}
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">%</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                  <div 
                    className="h-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${Math.min(100, averageCapacityPercentage)}%` }}
                  />
                </div>
              </div>

            </div>

            {/* ROUTE MAP AND ACTIVE ROUTES PANEL */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              
              {/* THE SVG COORDINATE GRID MAP (7 Cols) */}
              <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-slate-500" />
                    Interactive Routing Space (Grid Scale 100×100)
                  </h3>
                  <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-500 font-mono font-medium">
                    (0,0) to (100,100)
                  </span>
                </div>

                {/* SVG BOX */}
                <div className="bg-slate-900 rounded-lg aspect-square relative overflow-hidden border border-slate-950 flex items-center justify-center p-2 shadow-inner">
                  
                  {/* Map Backdrop Grid lines (representing academic grid paper) */}
                  <div className="absolute inset-0 opacity-10 pointer-events-none" style={{
                    backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)',
                    backgroundSize: '10% 10%'
                  }} />

                  {/* SVG Canvas */}
                  <svg 
                    id="route-map-svg"
                    viewBox="-5 -5 110 110" 
                    className="w-full h-full relative z-10"
                  >
                    {/* Define Arrow Marker for direction */}
                    <defs>
                      <marker
                        id="arrow"
                        viewBox="0 0 10 10"
                        refX="20" // Back off so arrow sits perfectly on node boundary
                        refY="5"
                        markerWidth="4"
                        markerHeight="4"
                        orient="auto-start-reverse"
                      >
                        <path d="M 0 1 L 10 5 L 0 9 z" fill="#ffffffcc" />
                      </marker>

                      {/* Custom grid paper lines */}
                      <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                        <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#ffffff15" strokeWidth="0.5" />
                      </pattern>
                    </defs>

                    <rect width="100" height="100" fill="url(#grid)" rx="2" />

                    {/* AXIS LABELS */}
                    <text x="2" y="98" fill="#ffffff40" fontSize="3" fontStyle="italic"> Beaumont Routing Zone </text>

                    {/* VEHICLE ROUTES */}
                    {activeResult.routes.map((vehicleRoute) => {
                      const theme = VEHICLE_THEMES[vehicleRoute.vehicleId - 1] || VEHICLE_THEMES[0];
                      if (vehicleRoute.route.length === 0) return null;

                      // Build SVG path
                      // Start at Depot -> Customer 1 -> ... -> Depot
                      let pathData = `M ${toSvgX(INITIAL_DEPOT.x)} ${toSvgY(INITIAL_DEPOT.y)}`;
                      
                      vehicleRoute.route.forEach((cust) => {
                        pathData += ` L ${toSvgX(cust.x)} ${toSvgY(cust.y)}`;
                      });
                      
                      // Return to Depot
                      pathData += ` L ${toSvgX(INITIAL_DEPOT.x)} ${toSvgY(INITIAL_DEPOT.y)}`;

                      return (
                        <g key={vehicleRoute.vehicleId}>
                          {/* Outer glowing path line */}
                          <path
                            d={pathData}
                            fill="none"
                            stroke={theme.stroke}
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="opacity-40"
                          />
                          {/* Inner precise path line with dynamic dash animation */}
                          <path
                            d={pathData}
                            fill="none"
                            stroke={theme.stroke}
                            strokeWidth="1"
                            strokeDasharray="4 2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            markerEnd="url(#arrow)"
                          >
                            <animate 
                              attributeName="stroke-dashoffset" 
                              values="30;0" 
                              dur="4s" 
                              repeatCount="indefinite" 
                            />
                          </path>
                        </g>
                      );
                    })}

                    {/* DRAW THE DEPOT */}
                    <g>
                      {/* Outer Pulse ring */}
                      <circle
                        cx={toSvgX(INITIAL_DEPOT.x)}
                        cy={toSvgY(INITIAL_DEPOT.y)}
                        r="6"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="0.8"
                        className="animate-ping"
                        style={{ transformOrigin: `${INITIAL_DEPOT.x}px ${100 - INITIAL_DEPOT.y}px`, animationDuration: '3s' }}
                      />
                      <circle
                        cx={toSvgX(INITIAL_DEPOT.x)}
                        cy={toSvgY(INITIAL_DEPOT.y)}
                        r="4"
                        fill="#f43f5e"
                        className="cursor-pointer"
                      />
                      {/* Star shape for depot */}
                      <path 
                        d="M 50 47.5 L 51.5 50.8 L 54.8 51.2 L 52.3 53.4 L 53 56.7 L 50 54.9 L 47 56.7 L 47.7 53.4 L 45.2 51.2 L 48.5 50.8 Z" 
                        fill="#ffffff" 
                      />
                      
                      {/* Label */}
                      <text
                        x={toSvgX(INITIAL_DEPOT.x)}
                        y={toSvgY(INITIAL_DEPOT.y) - 6}
                        fill="#ffffff"
                        fontSize="3"
                        fontWeight="bold"
                        textAnchor="middle"
                        className="pointer-events-none drop-shadow-md select-none"
                      >
                        DEPOT (Warehouse)
                      </text>
                    </g>

                    {/* DRAW THE CUSTOMERS */}
                    {customers.map((cust) => {
                      const isUnassigned = activeResult.unassignedCustomers.some(uc => uc.id === cust.id);
                      
                      // Find which vehicle is routing this customer
                      const assignedVehicle = activeResult.routes.find(r => 
                        r.route.some(stop => stop.id === cust.id)
                      );
                      
                      const theme = assignedVehicle 
                        ? VEHICLE_THEMES[assignedVehicle.vehicleId - 1] 
                        : null;

                      const nodeColor = theme ? theme.stroke : '#64748b'; // Slate gray for unassigned

                      return (
                        <g key={cust.id} className="group cursor-pointer">
                          
                          {/* Anchor line helper if unassigned */}
                          {isUnassigned && (
                            <circle
                              cx={toSvgX(cust.x)}
                              cy={toSvgY(cust.y)}
                              r="4"
                              fill="none"
                              stroke="#ef4444"
                              strokeWidth="0.5"
                              strokeDasharray="1 1"
                              className="animate-pulse"
                            />
                          )}

                          {/* Customer Node */}
                          <circle
                            cx={toSvgX(cust.x)}
                            cy={toSvgY(cust.y)}
                            r={cust.priority === 'High' ? '4.5' : '3.5'}
                            fill={isUnassigned ? '#334155' : nodeColor}
                            stroke={cust.priority === 'High' ? '#f59e0b' : '#ffffff'}
                            strokeWidth="0.8"
                          />

                          {/* Extra Red border for high priority if requested */}
                          {cust.priority === 'High' && (
                            <circle
                              cx={toSvgX(cust.x)}
                              cy={toSvgY(cust.y)}
                              r="6"
                              fill="none"
                              stroke="#f59e0b"
                              strokeWidth="0.4"
                            />
                          )}

                          {/* Demand count overlay inside or beside customer */}
                          <circle
                            cx={toSvgX(cust.x)}
                            cy={toSvgY(cust.y)}
                            r="1.8"
                            fill="#ffffff"
                          />
                          <text
                            x={toSvgX(cust.x)}
                            y={toSvgY(cust.y) + 0.6}
                            fill="#0f172a"
                            fontSize="1.8"
                            fontWeight="bold"
                            textAnchor="middle"
                            className="pointer-events-none select-none font-mono"
                          >
                            {cust.demand}
                          </text>

                          {/* Location details label beside customer */}
                          <text
                            x={toSvgX(cust.x)}
                            y={toSvgY(cust.y) + (cust.y > 50 ? 5.5 : -4.5)}
                            fill={isUnassigned ? '#94a3b8' : '#f8fafc'}
                            fontSize="2.5"
                            fontWeight="bold"
                            textAnchor="middle"
                            className="drop-shadow-[0_1.2px_1.2px_rgba(0,0,0,0.85)] font-sans pointer-events-none select-none"
                          >
                            {cust.name}
                          </text>
                          <text
                            x={toSvgX(cust.x)}
                            y={toSvgY(cust.y) + (cust.y > 50 ? 8 : -2)}
                            fill="#94a3b8"
                            fontSize="1.8"
                            textAnchor="middle"
                            className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] pointer-events-none select-none"
                          >
                            {cust.location} ({cust.x},{cust.y})
                          </text>

                          {/* Hover Tooltip Box (renders coordinates on hover) */}
                          <title>
                            {cust.name} ({cust.location})&#10;
                            Coordinates: ({cust.x}, {cust.y})&#10;
                            Demand: {cust.demand} units&#10;
                            Priority: {cust.priority}&#10;
                            Status: {isUnassigned ? 'Unassigned - Capacity Exceeded' : `Assigned to ${assignedVehicle ? VEHICLE_THEMES[assignedVehicle.vehicleId - 1].name : 'None'}`}
                          </title>
                        </g>
                      );
                    })}
                  </svg>

                  {/* MAP LEGEND (In-Map overlay) */}
                  <div className="absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur-xs text-[10px] text-slate-300 p-2.5 rounded border border-slate-800 flex flex-col gap-1.5 z-20">
                    <span className="font-bold text-white border-b border-slate-800 pb-1 flex items-center gap-1">
                      <HelpCircle className="w-3 h-3 text-indigo-400" />
                      Map Legend
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 bg-rose-500 rounded flex items-center justify-center text-white text-[7px] font-extrabold">★</span>
                      <span>Depot (Warehouse)</span>
                    </div>
                    {numVehicles >= 1 && (
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-1 bg-blue-500 rounded-sm inline-block" />
                        <span>Vehicle A Tour</span>
                      </div>
                    )}
                    {numVehicles >= 2 && (
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-1 bg-emerald-500 rounded-sm inline-block" />
                        <span>Vehicle B Tour</span>
                      </div>
                    )}
                    {numVehicles >= 3 && (
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-1 bg-violet-500 rounded-sm inline-block" />
                        <span>Vehicle C Tour</span>
                      </div>
                    )}
                    {numVehicles >= 4 && (
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-1 bg-amber-500 rounded-sm inline-block" />
                        <span>Vehicle D Tour</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full border border-dashed border-slate-400 bg-slate-800 inline-block" />
                      <span>Unassigned Stop</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full border border-amber-400 bg-slate-800 inline-block relative">
                        <span className="absolute inset-0.5 bg-amber-400 rounded-full" />
                      </span>
                      <span>High Priority Stop</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ACTIVE ROUTES LIST (4 Cols) */}
              <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-950 border-b border-slate-100 pb-2 mb-3 flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-slate-500" />
                    Active Fleet Routes
                  </h3>

                  <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-1">
                    {activeResult.routes.map((r) => {
                      const theme = VEHICLE_THEMES[r.vehicleId - 1];
                      const isActive = r.route.length > 0;

                      return (
                        <div 
                          key={r.vehicleId}
                          className={`p-3 rounded-lg border transition-all ${
                            isActive 
                              ? `bg-slate-50 ${theme.border}/20 border-l-4 ${theme.border}` 
                              : 'bg-slate-50/30 border-slate-200 opacity-60'
                          }`}
                        >
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                              <span className={`w-2.5 h-2.5 rounded-full`} style={{ backgroundColor: theme.stroke }} />
                              {theme.name}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                              isActive ? theme.badge : 'bg-slate-200 text-slate-500'
                            }`}>
                              {isActive ? 'Routing' : 'Idle'}
                            </span>
                          </div>

                          {isActive ? (
                            <div className="text-[11px] text-slate-600 mt-2 space-y-1.5">
                              <div className="flex justify-between">
                                <span>Vehicle Load:</span>
                                <span className="font-bold text-slate-900">{r.load} / {vehicleCapacity}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Est. Distance:</span>
                                <span className="font-bold text-slate-900">{r.distance} mi</span>
                              </div>
                              <div className="font-mono bg-white p-1 rounded border border-slate-200 mt-1 flex flex-wrap items-center gap-1 overflow-x-auto text-[9px] text-slate-500">
                                <span className="text-slate-400">Depot</span>
                                {r.route.map((cust) => (
                                  <span key={cust.id} className="flex items-center gap-1">
                                    <span>→</span>
                                    <span className="font-bold text-slate-800">{cust.name}</span>
                                  </span>
                                ))}
                                <span className="text-slate-400">→ Depot</span>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400 italic mt-1">No customers assigned under this configuration.</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live solver state notification */}
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[10px] text-slate-500 mt-3 flex items-start gap-1.5 leading-relaxed">
                  <span className="p-0.5 bg-slate-200 rounded text-slate-700 font-bold">Heuristic</span>
                  <span>
                    Heuristics run automatically. Distance uses sequential closest-node; Cost packs vehicles; Balanced shifts high-priority early.
                  </span>
                </div>
              </div>

            </div>

            {/* SIDE-BY-SIDE MULTI-OBJECTIVE COMPARISON TABLE */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-950 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-slate-500" />
                    Objective Comparison Analysis
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Compare performance metrics for all 3 routing strategies side by side for the exact same inputs
                  </p>
                </div>
                <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-1 rounded font-bold uppercase tracking-wider">
                  Recalculates Live
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                      <th className="py-3 px-4">Objective Strategy Mode</th>
                      <th className="py-3 px-3 text-right">Total Distance</th>
                      <th className="py-3 px-3 text-right">Vehicles Used</th>
                      <th className="py-3 px-3 text-right">Served / Unassigned</th>
                      <th className="py-3 px-3 text-right">Total Cost</th>
                      <th className="py-3 px-4 text-center">Demonstration Focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    
                    {/* ROW 1: Minimize Distance */}
                    <tr className={`hover:bg-slate-50/50 transition-colors ${objectiveMode === 'distance' ? 'bg-indigo-50/20 font-semibold text-slate-900' : 'text-slate-600'}`}>
                      <td className="py-3.5 px-4 flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${objectiveMode === 'distance' ? 'bg-indigo-600 animate-pulse' : 'bg-slate-300'}`} />
                        1. Minimize Distance
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-900">{distanceResult.totalDistance} mi</td>
                      <td className="py-3.5 px-3 text-right">{distanceResult.vehiclesUsedCount} of {numVehicles}</td>
                      <td className="py-3.5 px-3 text-right">
                        <span className="text-emerald-600 font-bold">{distanceResult.customersServedCount}</span>
                        <span className="text-slate-300"> / </span>
                        <span className={distanceResult.unassignedCustomers.length > 0 ? "text-rose-600 font-bold" : "text-slate-400"}>
                          {distanceResult.unassignedCustomers.length}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold font-mono text-slate-900">${distanceResult.totalCost.toFixed(1)}</td>
                      <td className="py-3.5 px-4 text-center text-[10px] text-slate-400">Routes strictly on closest-customer path</td>
                    </tr>

                    {/* ROW 2: Minimize Cost */}
                    <tr className={`hover:bg-slate-50/50 transition-colors ${objectiveMode === 'cost' ? 'bg-indigo-50/20 font-semibold text-slate-900' : 'text-slate-600'}`}>
                      <td className="py-3.5 px-4 flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${objectiveMode === 'cost' ? 'bg-indigo-600 animate-pulse' : 'bg-slate-300'}`} />
                        2. Minimize Cost
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-900">{costResult.totalDistance} mi</td>
                      <td className="py-3.5 px-3 text-right">{costResult.vehiclesUsedCount} of {numVehicles}</td>
                      <td className="py-3.5 px-3 text-right">
                        <span className="text-emerald-600 font-bold">{costResult.customersServedCount}</span>
                        <span className="text-slate-300"> / </span>
                        <span className={costResult.unassignedCustomers.length > 0 ? "text-rose-600 font-bold" : "text-slate-400"}>
                          {costResult.unassignedCustomers.length}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold font-mono text-slate-900">${costResult.totalCost.toFixed(1)}</td>
                      <td className="py-3.5 px-4 text-center text-[10px] text-slate-400">Consolidates load to save flat vehicle fees</td>
                    </tr>

                    {/* ROW 3: Balanced */}
                    <tr className={`hover:bg-slate-50/50 transition-colors ${objectiveMode === 'balanced' ? 'bg-indigo-50/20 font-semibold text-slate-900' : 'text-slate-600'}`}>
                      <td className="py-3.5 px-4 flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${objectiveMode === 'balanced' ? 'bg-indigo-600 animate-pulse' : 'bg-slate-300'}`} />
                        3. Balanced Mode
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-900">{balancedResult.totalDistance} mi</td>
                      <td className="py-3.5 px-3 text-right">{balancedResult.vehiclesUsedCount} of {numVehicles}</td>
                      <td className="py-3.5 px-3 text-right">
                        <span className="text-emerald-600 font-bold">{balancedResult.customersServedCount}</span>
                        <span className="text-slate-300"> / </span>
                        <span className={balancedResult.unassignedCustomers.length > 0 ? "text-rose-600 font-bold" : "text-slate-400"}>
                          {balancedResult.unassignedCustomers.length}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold font-mono text-slate-900">${balancedResult.totalCost.toFixed(1)}</td>
                      <td className="py-3.5 px-4 text-center text-[10px] text-slate-400">Pulls High Priority stops to earlier sequencing</td>
                    </tr>

                  </tbody>
                </table>
              </div>

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-[11px] text-slate-600 mt-4 leading-relaxed">
                <span className="font-bold text-slate-950 block mb-1">Academic Insights:</span>
                Distance and cost do not always align! Because activating an extra vehicle incurs a flat <span className="font-semibold text-slate-800">$20 fee</span>, the solver in <span className="font-semibold">Minimize Cost</span> mode may select a slightly longer route on a single vehicle over activating a second vehicle, saving $20 in fixed operational overhead. Change the <span className="underline">Cost per Mile</span> slider to observe this trade-off cross over!
              </div>
            </div>

          </section>

        </div>
      </main>
    </div>
  );
}
