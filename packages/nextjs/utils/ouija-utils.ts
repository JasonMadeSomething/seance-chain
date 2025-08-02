import { notification } from "./scaffold-eth";
import { createPublicClient, http } from "viem";
import { getTargetNetworks } from "./scaffold-eth/networks";
import { Abi, Address } from "viem";

/**
 * Fetches fragments for an Ouija session from events
 * @param ouijaId The ID of the ouija session
 * @param contractAddress The address of the OuijaContract
 * @param contractAbi The ABI of the OuijaContract
 * @returns An array of fragments
 */
export const fetchFragmentsFromEvents = async (
  ouijaId: bigint,
  contractAddress: string,
  contractAbi: Abi
): Promise<string[]> => {
  try {
    console.log(`Fetching fragments for ouija #${ouijaId.toString()} from ${contractAddress}`);
    
    // Get the target network from scaffold config
    const targetNetwork = getTargetNetworks()[0];
    console.log("Target network:", targetNetwork.id, targetNetwork.name);
    
    // Create a public client for the target network
    const publicClient = createPublicClient({
      chain: targetNetwork,
      transport: http(targetNetwork.rpcUrls.default.http[0])
    });
    
    console.log("Created public client for chain:", publicClient.chain.name, "with RPC URL:", targetNetwork.rpcUrls.default.http[0]);
    
    // Log contract address for debugging
    console.log("Using contract address:", contractAddress);
    
    // Fetch FragmentSubmitted events for this ouija session
    const fragmentEvents = await publicClient.getContractEvents({
      address: contractAddress as Address,
      abi: contractAbi,
      eventName: "FragmentSubmitted",
      fromBlock: 0n,
      toBlock: "latest",
      strict: false,
    });
    
    console.log(`Found ${fragmentEvents.length} total FragmentSubmitted events`);
    
    // Log the first event for debugging
    if (fragmentEvents.length > 0) {
      console.log("First event:", JSON.stringify(fragmentEvents[0], null, 2));
    } else {
      console.log("No events found. This could be because:");
      console.log("1. No fragments have been submitted");
      console.log("2. The contract address is incorrect");
      console.log("3. The event name is incorrect");
      console.log("4. The network configuration is incorrect");
    }
    
    // Filter events for this ouija ID
    const filteredEvents = fragmentEvents.filter(event => {
      if (!event.args) return false;
      const args = event.args as Record<string, unknown>;
      const eventOuijaId = args.ouijaId;
      return eventOuijaId !== undefined && BigInt(eventOuijaId as string | number) === ouijaId;
    });
    
    // Extract fragments from events
    const fragments = filteredEvents.map(event => {
      // The fragment is the third argument in the event (after ouijaId and participant)
      if (event.args && typeof event.args === 'object' && 'fragment' in event.args) {
        return event.args.fragment as string;
      }
      return "";
    }).filter(fragment => fragment !== "");
    
    console.log(`Found ${fragments.length} fragments for ouija #${ouijaId.toString()}`);
    
    // If no fragments found, return a default message
    if (fragments.length === 0) {
      return ["No message fragments found for this session"];
    }
    
    return fragments;
  } catch (error) {
    console.error("Error fetching fragments from events:", error);
    notification.error("Failed to fetch fragments from events");
    return [];
  }
};

/**
 * Combines fragments into a final message
 * @param fragments Array of message fragments
 * @returns The combined message
 */
export const combineFragments = (fragments: string[]): string => {
  if (!fragments || fragments.length === 0) {
    return "No fragments available";
  }
  
  // Simple concatenation with spaces
  return fragments.join(" ");
};

/**
 * Fetches and combines fragments for an Ouija session
 * @param ouijaId The ID of the ouija session
 * @param contractAddress The address of the OuijaContract
 * @param contractAbi The ABI of the OuijaContract
 * @returns The combined message
 */
export const fetchAndCombineFragments = async (
  ouijaId: bigint,
  contractAddress: string,
  contractAbi: Abi
): Promise<string> => {
  try {
    // Fetch fragments from events
    const fragments = await fetchFragmentsFromEvents(ouijaId, contractAddress, contractAbi);
    
    // Combine fragments
    const combinedMessage = combineFragments(fragments);
    
    return combinedMessage;
  } catch (error) {
    console.error("Error fetching and combining fragments:", error);
    notification.error("Failed to fetch and combine fragments: " + (error instanceof Error ? error.message : String(error)));
    // Return a more descriptive error message
    return "Error fetching message fragments. Please check console for details.";
  }
};
