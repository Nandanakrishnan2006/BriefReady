import { connection } from "next/server";
import { available, providerName } from "../server/ai/provider";
import { inputLimit } from "../validation/request";
import Workspace from "./Workspace";
export default async function Page() {
  await connection();
  return (
    <Workspace
      providerName={providerName()}
      enabled={available()}
      limit={inputLimit()}
    />
  );
}
