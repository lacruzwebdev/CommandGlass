export interface VehicleName { className: string; name: string; gameName: string | null }
export interface ShipUse {
  className: string | null; name: string; own: boolean; boarded: number; qtJumps: number;
  lost: number; sessions: number; firstUsed: string; lastUsed: string;
}
