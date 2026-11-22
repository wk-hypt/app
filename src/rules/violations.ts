export interface ViolationType {
  id: string;
  label: string;
  amount: number;
}

export const VIOLATIONS: ViolationType[] = [
  { id: 'unregistered', label: 'Did not register parking', amount: 50 },
  { id: 'double-park', label: 'Double parking', amount: 80 },
  { id: 'obstruct', label: 'Blocking an exit or driveway', amount: 70 },
  { id: 'reserved', label: 'Parking in a reserved bay', amount: 60 },
  { id: 'no-permit', label: 'No valid pass in a restricted zone', amount: 90 },
  { id: 'fire-lane', label: 'Parking in a fire lane', amount: 100 },
];
