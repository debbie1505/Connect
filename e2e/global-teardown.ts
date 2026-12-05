import { removeTestUser } from "./test-user";
export default async function globalTeardown() {
  await removeTestUser();
}
