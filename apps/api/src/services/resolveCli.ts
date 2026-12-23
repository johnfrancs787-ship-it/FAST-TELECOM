
export type CliResolutionInput = {
  preferredCli?: string | null;
  providerCli: string;
  supportsCustomCli: boolean;
};

export type CliResolution = {
  cli: string;
  source: "client" | "provider";
};

function normalizePhone(value: string): string | null {
  const phone = value.trim().replace(/[\s().-]/g, "");

  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return null;
  }

  return phone;
}

export function resolveCli(
  input: CliResolutionInput
): CliResolution {
  const providerCli = normalizePhone(input.providerCli);

  if (!providerCli) {
    throw new Error(
      "Le fournisseur SIP ne possède pas de CLI valide configuré."
    );
  }

  const preferredCli = input.preferredCli
    ? normalizePhone(input.preferredCli)
    : null;

  if (input.supportsCustomCli && preferredCli) {
    return {
      cli: preferredCli,
      source: "client",
    };
  }

  return {
    cli: providerCli,
    source: "provider",
  };
}
