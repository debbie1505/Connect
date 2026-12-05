import { createTestUser } from "./test-user";
export default async function globalSetup() {
  await createTestUser();
}
