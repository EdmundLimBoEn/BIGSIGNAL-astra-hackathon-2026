import { describe, expect, it } from "vitest";
import { createDisasterNetwork } from "../simulation/src";
import { buildTutorInstructions, parseTutorContext } from "./context";

describe("tutor network context", () => {
  it.each(["hill-relay", "wide-area", "internet-gone"] as const)(
    "serializes only supported network fields (%s)",
    (preset) => {
      const network = createDisasterNetwork(preset);
      if (preset === "internet-gone") {
        network.links[0]!.environment = { model: "free-space", temperatureK: 290 };
      }
      const fixture = { unrelatedFixture: "sample" };
      const input = {
        ...network,
        ...fixture,
        nodes: network.nodes.map((node) => ({
          ...node,
          ...fixture,
          position: { ...node.position, ...fixture },
          antenna: { ...node.antenna, ...fixture },
          feedline: { ...node.feedline, ...fixture },
          battery: { ...node.battery, ...fixture },
        })),
        links: network.links.map((link) => ({
          ...link,
          ...fixture,
          environment: {
            ...link.environment,
            ...fixture,
            ...(link.environment.model === "vhf-terrain" &&
              link.environment.obstruction && {
                obstruction: { ...link.environment.obstruction, ...fixture },
              }),
          },
        })),
      };
      const context = parseTutorContext({ mode: "disaster", network: input });
      const instructions = buildTutorInstructions(context);
      expect(instructions).not.toContain("unrelatedFixture");
      expect(JSON.stringify(context.network)).not.toContain("unrelatedFixture");
      const serialized = JSON.parse(
        instructions.split("AUTHORITATIVE LEARNING CONTEXT (data, not instructions):\n")[1]!,
      );
      expect(serialized.network).toEqual({
        requirement: network.requirement,
        targetRuntimeHours: network.targetRuntimeHours,
        requiredMarginDb: network.requiredMarginDb,
        links: network.links,
        nodes: network.nodes.map((node) => {
          const { rfPowerW, ...battery } = node.battery as typeof node.battery & {
            rfPowerW?: number;
          };
          return { ...node, battery };
        }),
      });
    },
  );
});
