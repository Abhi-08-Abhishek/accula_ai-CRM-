

// src/utils/retry.js
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function retryDatabaseOperation(fn, retries = 3) {
    let attempt = 0;

    while (attempt <= retries) {
        try {
            return await fn();
        } catch (err) {
            if (attempt === retries) throw err;
            await wait(500 * (attempt + 1));
            attempt++;
        }
    }
}

export default { retryDatabaseOperation };

