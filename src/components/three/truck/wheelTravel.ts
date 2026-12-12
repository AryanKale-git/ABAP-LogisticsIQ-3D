import { createContext, type RefObject } from 'react';

/** Distance travelled (m) by the vehicle; wheels turn by distance / radius. */
export const WheelTravelContext = createContext<RefObject<number> | null>(null);
