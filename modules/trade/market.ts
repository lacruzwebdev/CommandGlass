export interface UexTerminal {
  id: number;
  name: string;
  displayname: string;
  nickname: string;
  star_system_name: string | null;
  planet_name: string | null;
  moon_name: string | null;
  space_station_name: string | null;
  city_name: string | null;
  outpost_name: string | null;
  is_available_live: number;
  is_visible: number;
  is_player_owned: number;
  max_container_size: number | null;
}

export interface UexCommodity {
  id: number;
  name: string;
  code: string;
  is_illegal: number;
  is_raw: number;
}

export interface UexPrice {
  id_commodity: number;
  id_terminal: number;
  price_buy: number;
  price_sell: number;
  scu_buy: number;
  scu_sell_stock: number;
  scu_sell: number;
  date_modified: number;
  commodity_name: string;
  terminal_name: string;
}

export interface UexVehicle {
  id: number;
  name: string;
  name_full: string;
  scu: number;
  company_name: string | null;
}

export interface TradeMarket {
  readonly configured: boolean;
  readonly lastError: string | null;
  fetchedAt(resource: string): string | null;
  terminals(): Promise<UexTerminal[]>;
  commodities(): Promise<UexCommodity[]>;
  vehicles(): Promise<UexVehicle[]>;
  prices(): Promise<UexPrice[]>;
}
