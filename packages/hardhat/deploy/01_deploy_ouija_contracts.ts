import { HardhatRuntimeEnvironment } from "hardhat/types";
import { DeployFunction } from "hardhat-deploy/types";

/**
 * Deploys the OuijaContract and OuijaNFT contracts
 *
 * @param hre HardhatRuntimeEnvironment object.
 */
const deployOuijaContracts: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  // Deploy OuijaContract first
  const ouijaContractDeployment = await deploy("OuijaContract", {
    from: deployer,
    args: [], // No constructor arguments
    log: true,
    autoMine: true,
  });

  console.log("🔮 OuijaContract deployed at:", ouijaContractDeployment.address);

  // Deploy OuijaNFT with the OuijaContract address
  const ouijaNFTDeployment = await deploy("OuijaNFT", {
    from: deployer,
    args: [ouijaContractDeployment.address], // Pass the OuijaContract address
    log: true,
    autoMine: true,
  });

  console.log("🖼️ OuijaNFT deployed at:", ouijaNFTDeployment.address);

  // Get the deployed contracts to interact with them after deploying if needed
  // const ouijaContract = await hre.ethers.getContract<Contract>("OuijaContract", deployer);
  // const ouijaNFT = await hre.ethers.getContract<Contract>("OuijaNFT", deployer);

  console.log("✅ OuijaContract and OuijaNFT deployed successfully");
};

export default deployOuijaContracts;

// Tags are useful if you have multiple deploy files and only want to run one of them.
// e.g. yarn deploy --tags OuijaContracts
deployOuijaContracts.tags = ["OuijaContracts"];
