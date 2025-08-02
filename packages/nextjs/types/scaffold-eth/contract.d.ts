// Extend the scaffold-eth contract types to include our renamed contracts
declare module "~~/utils/scaffold-eth/contract" {
  export type ContractName = "SeanceContract" | "SeanceNFT" | "YourContract" | "OuijaContract" | "OuijaNFT";
}
