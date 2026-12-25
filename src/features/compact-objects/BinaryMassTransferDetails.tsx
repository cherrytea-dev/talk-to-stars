import { FLOW_REFERENCES } from "./binaryFlowModel";
import { stellarTopologyTargetId } from "../stellar/stellarSystemTargets";
import type { MaterializedCataloguedStellarSystem } from "../stellar/cataloguedStellarSystemTypes";
import { MASS_TRANSFER_LABELS } from "./binaryMassTransfer";

export function BinaryMassTransferDetails({
  systems,
  selectedId,
  onVisit,
}: {
  systems: readonly MaterializedCataloguedStellarSystem[];
  selectedId: string;
  onVisit: (targetId: string) => void;
}) {
  return systems.flatMap((system) =>
    (system.massTransfers ?? []).flatMap((transfer) => {
      const pairId = stellarTopologyTargetId(system.descriptor.id, transfer.centreNodeId);
      if (
        ![system.descriptor.id, pairId, transfer.donorId, transfer.accretorId].includes(selectedId)
      )
        return [];
      const reference = FLOW_REFERENCES[transfer.mechanism];
      return (
        <section
          className="object-fact"
          aria-label="Mass transfer"
          key={transfer.donorId + transfer.accretorId}
        >
          <strong>{MASS_TRANSFER_LABELS[transfer.mechanism]}</strong>
          <p>
            {transfer.mechanism === "roche-overflow"
              ? "Gas leaves the Roche-filling donor at L1. Its curved path meets the disk in a heated arc along the rim."
              : "The donor sheds a stellar wind. Part of the wind focuses toward the companion and feeds its disk."}
          </p>
          <p>
            {reference.description}. Its outer flow is scaled to the pair and held in the rotating
            frame. The inner disk continues to the modelled ISCO. Colours are illustrative.
          </p>
          <p className="source-links">
            <a href={transfer.source.url} target="_blank" rel="noreferrer">
              {transfer.source.label} ↗
            </a>
            {" · "}
            <a href={reference.url} target="_blank" rel="noreferrer">
              {reference.label} ↗
            </a>
          </p>
          <button className="secondary-button" type="button" onClick={() => onVisit(pairId)}>
            View transferring pair
          </button>
        </section>
      );
    }),
  );
}
