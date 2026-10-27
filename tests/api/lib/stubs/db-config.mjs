/* Stand-in for @/config/dbConfig: these tests must not open a connection.

   A route calls connectDB() before anything else, so the stub has to resolve —
   but it must not make the test depend on a running mongod. Any query that
   gets past the guards is answered by the model stub beside this file. */
export const connectDB = async () => {};
export default connectDB;
