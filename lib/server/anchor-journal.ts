import "server-only";
import type { PreparedAnchor } from "./anchor-delivery";
import { ApiError } from "./http";
import { getSupabase } from "./supabase";

type ClosedState = "failed" | "expired";
type ReservedAnchor = PreparedAnchor & { state: "prepared" | "finalized" | ClosedState };

function journal() {
  const sb = getSupabase();
  if (!sb) throw new ApiError(503, "Los pagos requieren almacenamiento persistente");
  return sb;
}

export async function getReservedAnchor(reportId: string) {
  const { data, error } = await journal().from("treasury_anchors").select("*").eq("report_id", reportId).maybeSingle();
  if (error) throw error;
  return data as ReservedAnchor | null;
}

export async function reserveAnchor(reportId: string, address: string, proposed: PreparedAnchor) {
  const { data, error } = await journal().rpc("reserve_eco_anchor", {
    p_report: reportId,
    p_wallet: address,
    p_signature: proposed.signature,
    p_transaction: proposed.transaction_b64,
    p_blockhash: proposed.blockhash,
    p_last_valid_block_height: proposed.last_valid_block_height,
    p_reward_lamports: proposed.reward_lamports,
  }).maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(409, "El reporte no admite un nuevo pago");
  return data as ReservedAnchor;
}

export async function closeAnchor(reportId: string, signature: string, state: ClosedState) {
  const { error } = await journal().rpc("close_eco_anchor", { p_report: reportId, p_signature: signature, p_state: state });
  if (error) throw error;
}
