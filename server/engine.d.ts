export function createGame(options?: Record<string, unknown>): any
export function submitAction(game: any, action: Record<string, unknown>): Promise<any>
export function autoAdvance(game: any): Promise<any>
export function publicState(game: any): any
export function getVisibleEvents(game: any, since?: number): any[]
