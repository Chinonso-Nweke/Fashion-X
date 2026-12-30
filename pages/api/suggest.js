import { createHandler } from '../../lib/suggestHandler';

// Image requests can take longer than the default 10 seconds.
export const config = { maxDuration: 60 };

export default createHandler();
