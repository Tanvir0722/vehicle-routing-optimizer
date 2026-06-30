/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Customer {
  id: number;
  name: string;
  location: string;
  x: number;
  y: number;
  demand: number;
  priority: 'High' | 'Normal';
}

export interface Depot {
  name: string;
  location: string;
  x: number;
  y: number;
}

export interface VehicleRoute {
  vehicleId: number;
  route: Customer[]; // Ordered customers visited (excluding depot)
  load: number;
  distance: number;
  cost: number;
}

export interface SolverResult {
  modeName: string;
  routes: VehicleRoute[];
  totalDistance: number;
  totalCost: number;
  vehiclesUsedCount: number;
  customersServedCount: number;
  unassignedCustomers: Customer[];
}

/**
 * Calculates Euclidean distance between two coordinates
 */
export function calculateDistance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.sqrt(Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2));
}

/**
 * Solves the Vehicle Routing Problem (VRP) using deterministic heuristics
 * tailored to demonstrate the selected academic objectives.
 */
export function solveVRP(
  depot: Depot,
  customers: Customer[],
  numVehicles: number,
  vehicleCapacity: number,
  costPerMile: number,
  mode: 'distance' | 'cost' | 'balanced'
): SolverResult {
  // Copy customers to avoid mutating original state
  const customerPool = customers.map(c => ({ ...c }));
  const assignedSet = new Set<number>();

  const routes: VehicleRoute[] = Array.from({ length: numVehicles }, (_, i) => ({
    vehicleId: i + 1,
    route: [],
    load: 0,
    distance: 0,
    cost: 0,
  }));

  if (mode === 'distance') {
    // MODE 1: MINIMIZE DISTANCE
    // Sequential Greedy Proximity: Build routes one vehicle at a time by picking the closest fitting customer.
    for (let v = 0; v < numVehicles; v++) {
      const vehicle = routes[v];
      let currentX = depot.x;
      let currentY = depot.y;

      while (true) {
        // Find remaining unassigned customers that fit in this vehicle
        const available = customerPool.filter(
          c => !assignedSet.has(c.id) && vehicle.load + c.demand <= vehicleCapacity
        );

        if (available.length === 0) break;

        // Pick closest customer to current vehicle location
        let closest: Customer | null = null;
        let minDistance = Infinity;

        for (const c of available) {
          const dist = calculateDistance(currentX, currentY, c.x, c.y);
          if (dist < minDistance) {
            minDistance = dist;
            closest = c;
          }
        }

        if (closest) {
          vehicle.route.push(closest);
          vehicle.load += closest.demand;
          assignedSet.add(closest.id);
          currentX = closest.x;
          currentY = closest.y;
        } else {
          break;
        }
      }
    }
  } else if (mode === 'cost') {
    // MODE 2: MINIMIZE COST
    // Bin-Packing First (sort by descending demand), activate vehicles only when needed.
    // Try to pack as many customers into already activated vehicles as possible.
    const sortedCustomers = [...customerPool].sort((a, b) => b.demand - a.demand);
    const vehicleAssignments: { [vehicleId: number]: Customer[] } = {};
    const vehicleLoads: { [vehicleId: number]: number } = {};

    for (let v = 0; v < numVehicles; v++) {
      vehicleAssignments[v + 1] = [];
      vehicleLoads[v + 1] = 0;
    }

    for (const customer of sortedCustomers) {
      let assigned = false;

      // 1. Try to assign to an already active vehicle (has customers) that has capacity
      const activeVehicleIds = Object.keys(vehicleAssignments)
        .map(Number)
        .filter(id => vehicleAssignments[id].length > 0);

      // Try to find the active vehicle that has enough capacity and is closest to the customer
      let bestActiveId = -1;
      let bestDistance = Infinity;

      for (const vId of activeVehicleIds) {
        if (vehicleLoads[vId] + customer.demand <= vehicleCapacity) {
          // Calculate distance from the last customer in that vehicle to this customer
          const lastCust = vehicleAssignments[vId][vehicleAssignments[vId].length - 1];
          const dist = calculateDistance(lastCust.x, lastCust.y, customer.x, customer.y);
          if (dist < bestDistance) {
            bestDistance = dist;
            bestActiveId = vId;
          }
        }
      }

      if (bestActiveId !== -1) {
        vehicleAssignments[bestActiveId].push(customer);
        vehicleLoads[bestActiveId] += customer.demand;
        assignedSet.add(customer.id);
        assigned = true;
      }

      // 2. If not assigned, assign to the first empty vehicle
      if (!assigned) {
        const emptyVehicleId = Object.keys(vehicleAssignments)
          .map(Number)
          .find(id => vehicleAssignments[id].length === 0);

        if (emptyVehicleId && customer.demand <= vehicleCapacity) {
          vehicleAssignments[emptyVehicleId].push(customer);
          vehicleLoads[emptyVehicleId] += customer.demand;
          assignedSet.add(customer.id);
          assigned = true;
        }
      }
    }

    // Now, order the routes of each vehicle using a standard Nearest Neighbor TSP tour
    for (let v = 0; v < numVehicles; v++) {
      const vehicle = routes[v];
      const assignedCustomers = vehicleAssignments[vehicle.vehicleId] || [];
      const visitedInVehicle = new Set<number>();
      let currentX = depot.x;
      let currentY = depot.y;

      while (visitedInVehicle.size < assignedCustomers.length) {
        let nextCust: Customer | null = null;
        let minDistance = Infinity;

        for (const c of assignedCustomers) {
          if (!visitedInVehicle.has(c.id)) {
            const dist = calculateDistance(currentX, currentY, c.x, c.y);
            if (dist < minDistance) {
              minDistance = dist;
              nextCust = c;
            }
          }
        }

        if (nextCust) {
          vehicle.route.push(nextCust);
          vehicle.load += nextCust.demand;
          visitedInVehicle.add(nextCust.id);
          currentX = nextCust.x;
          currentY = nextCust.y;
        } else {
          break;
        }
      }
    }
  } else {
    // MODE 3: BALANCED
    // Multi-objective Sequential routing incorporating Priority and Proximity.
    // High-priority customers receive a virtual distance discount, serving them earlier.
    for (let v = 0; v < numVehicles; v++) {
      const vehicle = routes[v];
      let currentX = depot.x;
      let currentY = depot.y;

      while (true) {
        const available = customerPool.filter(
          c => !assignedSet.has(c.id) && vehicle.load + c.demand <= vehicleCapacity
        );

        if (available.length === 0) break;

        let bestCustomer: Customer | null = null;
        let bestScore = Infinity; // Lower is better

        for (const c of available) {
          const dist = calculateDistance(currentX, currentY, c.x, c.y);
          // Apply virtual distance discount for high priority
          const priorityBonus = c.priority === 'High' ? 45 : 0;
          const score = dist - priorityBonus;

          if (score < bestScore) {
            bestScore = score;
            bestCustomer = c;
          }
        }

        if (bestCustomer) {
          vehicle.route.push(bestCustomer);
          vehicle.load += bestCustomer.demand;
          assignedSet.add(bestCustomer.id);
          currentX = bestCustomer.x;
          currentY = bestCustomer.y;
        } else {
          break;
        }
      }
    }
  }

  // Calculate distances, cost and vehicles used
  let totalDistance = 0;
  let vehiclesUsed = 0;

  for (const vehicle of routes) {
    if (vehicle.route.length > 0) {
      vehiclesUsed++;
      let dist = 0;
      let currentX = depot.x;
      let currentY = depot.y;

      for (const stop of vehicle.route) {
        dist += calculateDistance(currentX, currentY, stop.x, stop.y);
        currentX = stop.x;
        currentY = stop.y;
      }
      // Return to depot
      dist += calculateDistance(currentX, currentY, depot.x, depot.y);

      vehicle.distance = Math.round(dist * 10) / 10;
      vehicle.cost = Math.round((vehicle.distance * costPerMile + 20) * 10) / 10;
      totalDistance += vehicle.distance;
    } else {
      vehicle.distance = 0;
      vehicle.cost = 0;
    }
  }

  // Total Cost Formula:
  // Total Cost = Total Distance * Cost per Mile + Vehicles Used * 20
  const totalCost = Math.round((totalDistance * costPerMile + vehiclesUsed * 20) * 10) / 10;
  const unassignedCustomers = customerPool.filter(c => !assignedSet.has(c.id));
  const customersServed = customers.length - unassignedCustomers.length;

  return {
    modeName: mode === 'distance' ? 'Minimize Distance' : mode === 'cost' ? 'Minimize Cost' : 'Balanced',
    routes,
    totalDistance: Math.round(totalDistance * 10) / 10,
    totalCost,
    vehiclesUsedCount: vehiclesUsed,
    customersServedCount: customersServed,
    unassignedCustomers,
  };
}
