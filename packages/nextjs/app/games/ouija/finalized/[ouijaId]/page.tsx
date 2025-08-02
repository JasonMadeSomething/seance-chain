"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount, usePublicClient } from "wagmi";
// Removed unused import: import { readContract } from "wagmi/actions";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { Address } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";
import { prepareAndUploadMetadata } from "~~/utils/nft-utils";
// Removed unused import: import { fetchAndCombineFragments } from "~~/utils/ouija-utils";
import { useDeployedContractInfo } from "~~/hooks/scaffold-eth";

interface OuijaDetails {
  id: bigint;
  question: string;
  initiator: string;
  participantCount: bigint;
  fragmentCount: bigint;
  finalized: boolean;
  startTime: bigint;
  finalMessage: string;
  nftAddress: string;
  nftTokenId: bigint;
}

export default function FinalizedOuijaPage() {
  const params = useParams();
  const router = useRouter();
  const { address: connectedAddress } = useAccount();
  const { ouijaId } = params;
  // Parse ouijaId to bigint with validation
  const ouijaIdBigInt = (() => {
    try {
      // Make sure ouijaId is a valid number string before converting to BigInt
      if (!ouijaId || !/^\d+$/.test(ouijaId as string)) {
        return BigInt(0);
      }
      return BigInt(ouijaId as string);
    } catch (error) {
      console.error("Error converting ouijaId to BigInt:", error);
      return BigInt(0);
    }
  })();

  const [ouijaDetails, setOuijaDetails] = useState<OuijaDetails | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [hasNFT, setHasNFT] = useState(false);
  const [isMinting, setIsMinting] = useState(false);
  const [finalMessage, setFinalMessage] = useState<string>("");
  const [isLoadingFragments, setIsLoadingFragments] = useState<boolean>(false);
  const [usingRealFragments, setUsingRealFragments] = useState<boolean>(false);

  // Get ouija details
  const { data: ouijaData, isLoading: isLoadingDetails } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "getOuijaDetails",
    args: [ouijaIdBigInt],
  });

  // Get participants
  const { data: participantsData, isLoading: isLoadingParticipants } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "getParticipants",
    args: [ouijaIdBigInt],
  });

  // Get contract info for event fetching
  const { data: contractInfo } = useDeployedContractInfo("OuijaContract");

  // Check if NFT was minted
  const { data: nftTokenId, isLoading: isLoadingNFT } = useScaffoldReadContract({
    contractName: "OuijaNFT",
    functionName: "ouijaToToken",
    args: [ouijaIdBigInt],
  });
  
  // Write contract function to mint NFT
  const { writeContractAsync: mintNFT } = useScaffoldWriteContract({
    contractName: "OuijaNFT",
    functionName: "mintOuijaNFT",
  });

  // Update local state when contract data changes
  useEffect(() => {
    if (ouijaData) {
      // Handle the contract return data with proper typing
      // The getOuijaDetails function returns [question, initiator, participantCount, fragmentCount, finalized, startTime]
      const question = ouijaData[0];
      const initiator = ouijaData[1];
      const participantCount = ouijaData[2];
      const fragmentCount = ouijaData[3];
      const finalized = ouijaData[4];
      const startTime = ouijaData[5];
      
      console.log("Ouija details from contract:", {
        question, initiator, participantCount, fragmentCount, finalized, startTime
      });
      
      // Create the ouija details object with proper types
      setOuijaDetails({
        id: ouijaIdBigInt,
        question,
        initiator,
        participantCount,
        fragmentCount,
        finalized,
        startTime,
        finalMessage: "", // Will be updated from events
        nftAddress: "0x0000000000000000000000000000000000000000", // Default value
        nftTokenId: BigInt(0), // Default value
      });
      
      // Check if NFT was minted
      if (nftTokenId && nftTokenId > BigInt(0)) {
        setOuijaDetails(prev => {
          if (!prev) return null;
          return {
            ...prev,
            nftTokenId
          };
        });
        
        // If NFT token ID exists, it means the NFT was minted
        setHasNFT(true);
      }
    }
  }, [ouijaData, nftTokenId, connectedAddress, ouijaIdBigInt]);

  // Update participants when data changes
  useEffect(() => {
    if (participantsData) {
      setParticipants(participantsData);
    }
  }, [participantsData]);
  
  // Get finalized message directly from contract (fallback to hardcoded message)
  const { data: contractMessage } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "combineFragments",
    args: [ouijaIdBigInt],
  });

  // Get public client for direct event access
  const publicClient = usePublicClient();
  
  // Log network configuration on component mount
  useEffect(() => {
    if (publicClient) {
      console.log("Connected to network:", {
        chainId: publicClient.chain.id,
        chainName: publicClient.chain.name,
        rpcUrl: publicClient.transport.url || 'Unknown'
      });
      
      if (contractInfo) {
        console.log("Contract info:", {
          address: contractInfo.address,
          deployedNetwork: contractInfo.deployedNetwork,
          chainId: contractInfo.chainId
        });
        
        // Validate network configuration
        if (publicClient.chain.id !== Number(contractInfo.chainId)) {
          console.warn("⚠️ Network mismatch: Frontend connected to chain ID", publicClient.chain.id, 
                      "but contract deployed on chain ID", contractInfo.chainId);
          notification.warning(
            `Network mismatch detected! Please switch to the correct network (${contractInfo.deployedNetwork}).`
          );
        } else {
          console.log("✅ Network configuration validated: Frontend and contract on same network");
        }
      }
    }
  }, [publicClient, contractInfo]);

  useEffect(() => {
    if (!contractInfo || !ouijaIdBigInt || !publicClient) return;
    
    setIsLoadingFragments(true);
    
    // Function to try getting fragments directly from contract storage
    const tryGetFragmentsFromContract = async () => {
      try {
        console.log("Trying to get fragments directly from contract storage");
        
        if (!contractInfo || !ouijaIdBigInt || !publicClient) {
          throw new Error("Missing required data for contract call");
        }
        
        // Try to read fragments directly from contract if available
        const fragments = await publicClient.readContract({
          address: contractInfo.address as `0x${string}`,
          abi: contractInfo.abi,
          functionName: "getFragments",
          args: [ouijaIdBigInt],
        });
        
        console.log("Got fragments from contract:", fragments);
        
        if (fragments && Array.isArray(fragments) && fragments.length > 0) {
          const message = fragments.join(" ");
          console.log("Combined fragments from contract:", message);
          setFinalMessage(message);
          setUsingRealFragments(true);
          return;
        }
      } catch (error) {
        console.error("Error getting fragments from contract:", error);
      }
      
      // If all else fails, use the contract message as fallback
      if (contractMessage && typeof contractMessage === "string") {
        setFinalMessage(contractMessage);
      } else {
        setFinalMessage("Hello from the other side We hear you"); // Hardcoded fallback
      }
      setUsingRealFragments(false);
    };
    
    // Set a timeout to ensure we don't get stuck loading forever
    const timeoutId = setTimeout(() => {
      if (isLoadingFragments) {
        console.log("Fragment loading timed out, using fallback");
        setIsLoadingFragments(false);
        
        // Try to get fragments directly from contract storage as a last resort
        tryGetFragmentsFromContract();
      }
    }, 5000); // 5 second timeout
    
    const fetchFragmentsDirectly = async () => {
      if (!contractInfo || !ouijaIdBigInt || !publicClient) return;
      
      setIsLoadingFragments(true);
      try {
        console.log(`Fetching fragments directly for ouija #${ouijaIdBigInt.toString()} from ${contractInfo.address}`);
        console.log("Contract ABI:", JSON.stringify(contractInfo.abi.filter((item: any) => item.type === "event" && item.name === "FragmentSubmitted"), null, 2));
        console.log("Using public client for chain:", publicClient.chain.name);
        
        // Find the FragmentSubmitted event ABI
        const fragmentSubmittedEvent = contractInfo.abi.find((item: any) => 
          item.type === "event" && item.name === "FragmentSubmitted"
        );
        
        if (!fragmentSubmittedEvent) {
          throw new Error("FragmentSubmitted event not found in ABI");
        }
        
        console.log("Using event ABI:", fragmentSubmittedEvent);
        
        // Try with a specific filter for this ouija ID
        console.log(`Filtering for ouija ID: ${ouijaIdBigInt.toString()}`);
        
        // Fetch FragmentSubmitted events directly
        const fragmentEvents = await publicClient.getContractEvents({
          address: contractInfo.address as `0x${string}`,
          abi: contractInfo.abi,
          eventName: "FragmentSubmitted",
          fromBlock: 0n,
          toBlock: "latest",
          strict: false,
          args: {
            // Try to filter by the ouijaId directly
            ouijaId: ouijaIdBigInt
          }
        });
        
        console.log(`Found ${fragmentEvents.length} total FragmentSubmitted events`);
        
        // Helper function to safely stringify objects with BigInt values
        const safeStringify = (obj: any) => {
          return JSON.stringify(obj, (_, value) => 
            typeof value === 'bigint' ? value.toString() : value
          , 2);
        };
        
        // Log the first event for debugging
        if (fragmentEvents.length > 0) {
          console.log("First event:", safeStringify(fragmentEvents[0]));
          
          // Log all events for this session
          const sessionEvents = fragmentEvents.filter(event => {
            if (!event.args) return false;
            const args = event.args as Record<string, unknown>;
            const eventOuijaId = args.ouijaId;
            return eventOuijaId !== undefined && BigInt(eventOuijaId as string | number) === ouijaIdBigInt;
          });
          
          console.log(`Found ${sessionEvents.length} events specifically for ouija #${ouijaIdBigInt.toString()}`);
          if (sessionEvents.length > 0) {
            console.log("Session events:", safeStringify(sessionEvents));
          }
        } else {
          console.log("No events found. This could be because:");
          console.log("1. No fragments have been submitted");
          console.log("2. The contract address is incorrect");
          console.log("3. The event name is incorrect");
          console.log("4. The network configuration is incorrect");
          console.log("Current chain:", publicClient.chain);
        }
        
        // We already filtered by ouijaId in the query, but double-check
        console.log("Raw events:", fragmentEvents);
        
        // Define a type for the event args
        type FragmentSubmittedEvent = {
          args: {
            ouijaId: bigint;
            participant: string;
            fragment: string;
          };
        };
        
        // Filter events for this ouija ID
        const filteredEvents = fragmentEvents.filter(event => {
          // Type guard to check if event has args with ouijaId
          const hasArgs = event && typeof event === "object" && "args" in event;
          if (!hasArgs) return false;
          
          // Cast to our expected type
          const typedEvent = event as unknown as FragmentSubmittedEvent;
          return typedEvent.args.ouijaId === ouijaIdBigInt;
        });
        
        console.log(`Found ${filteredEvents.length} fragments for ouija #${ouijaIdBigInt.toString()}`);
        
        // Extract fragments from events
        const fragments = filteredEvents.map(event => {
          // Cast to our expected type
          const typedEvent = event as unknown as FragmentSubmittedEvent;
          const fragment = typedEvent.args.fragment;
          console.log("Found fragment:", fragment);
          return fragment;
        }).filter(fragment => fragment !== "");
        
        // Combine fragments
        let message;
        if (fragments.length > 0) {
          message = fragments.join(" ");
          console.log("Using real fragments from events:", message);
          setUsingRealFragments(true);
        } else {
          // If no fragments found in events but we have fragment count > 0,
          // this means fragments were submitted but we can't retrieve them from events
          if (ouijaDetails && ouijaDetails.fragmentCount > 0) {
            console.log("Fragments exist but couldn't be retrieved from events. Using fallback.");
            message = contractMessage as string || "Hello from the other side We hear you";
            setUsingRealFragments(false);
          } else {
            message = "No message fragments found";
            setUsingRealFragments(false);
          }
        }
        console.log("Combined message:", message);
        
        setFinalMessage(message);
        
        // Update ouijaDetails with the final message
        setOuijaDetails(prev => {
          if (!prev) return null;
          return {
            ...prev,
            finalMessage: message
          };
        });
      } catch (error) {
        console.error("Error fetching fragments:", error);
        
        // Log detailed error information
        console.log("Contract info:", contractInfo);
        console.log("Chain ID:", publicClient?.chain.id);
        console.log("Network name:", publicClient?.chain.name);
        console.log("RPC URL:", publicClient?.transport.url || "Unknown");
        
        // Show more informative error message
        notification.error(`Failed to fetch message fragments: ${error instanceof Error ? error.message : "Unknown error"}`);
        
        // Use the contract message as fallback
        if (contractMessage && typeof contractMessage === "string") {
          setFinalMessage(contractMessage);
        } else {
          setFinalMessage("Hello from the other side We hear you"); // Hardcoded fallback
        }
        setUsingRealFragments(false);
      } finally {
        setIsLoadingFragments(false);
      }
    };
    
    fetchFragmentsDirectly();
    
    // Clean up timeout
    return () => clearTimeout(timeoutId);
  }, [contractInfo, ouijaIdBigInt, contractMessage, publicClient, isLoadingFragments, ouijaDetails]);

  // Redirect if not finalized
  useEffect(() => {
    if (ouijaDetails && !ouijaDetails.finalized) {
      router.push(`/games/ouija/ritual/${ouijaId}`);
    }
  }, [ouijaDetails, ouijaId, router]);

  // Handle NFT minting
  const handleMintNFT = async () => {
    if (!ouijaDetails) return;
    
    try {
      setIsMinting(true);
      notification.info("Preparing NFT metadata...");
      
      // Generate and upload metadata
      const tokenURI = await prepareAndUploadMetadata(ouijaDetails);
      
      notification.info("Minting NFT...");
      
      // Call the contract to mint the NFT
      const tx = await mintNFT({
        args: [ouijaDetails.id, tokenURI],
      });
      
      notification.success("NFT minted successfully!");
      
      // Update the UI to show the NFT was minted
      setHasNFT(true);
    } catch (error) {
      console.error("Error minting NFT:", error);
      notification.error("Failed to mint NFT");
    } finally {
      setIsMinting(false);
    }
  };
  
  // Loading state
  if (isLoadingDetails || isLoadingParticipants || isLoadingFragments || isLoadingNFT) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  // Not found state
  if (!ouijaDetails) {
    return (
      <div className="container mx-auto p-4 max-w-5xl">
        <div className="alert alert-error">
          <div>
            <span>Ouija board session not found. This session may not exist.</span>
          </div>
        </div>
        <div className="mt-4">
          <button className="btn btn-primary" onClick={() => router.push("/games/ouija/my-boards")}>
            Back to My Ouija Boards
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-5xl">
      <div className="flex items-center mb-6">
        <button onClick={() => router.push("/games/ouija/my-boards")} className="mr-4">
          <ArrowLeftIcon className="h-6 w-6 text-primary" />
        </button>
        <h1 className="text-4xl font-bold vhs-effect">Finalized Ouija Board</h1>
      </div>

      <div className="card bg-base-200 shadow-xl mb-8">
        <div className="card-body">
          <h2 className="card-title text-2xl font-bold text-primary">{ouijaDetails.question}</h2>
          
          <div className="divider"></div>
          
          <div className="bg-base-300 p-6 rounded-lg mb-6">
            <h3 className="text-xl font-semibold mb-4">The Spirits Respond:</h3>
            
            {isLoadingFragments ? (
              <div className="flex flex-col items-center justify-center py-4">
                <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-primary"></div>
                <p className="mt-4 text-primary">Channeling the spirits...</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-2xl italic text-center py-4">{finalMessage}</p>
                
                {!usingRealFragments && ouijaDetails && ouijaDetails.fragmentCount > 0 && (
                  <p className="text-sm text-yellow-400 mt-2">
                    (Using fallback message - real fragments could not be retrieved from blockchain events)
                  </p>
                )}
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-semibold mb-2">Session Details</h3>
              <div className="space-y-2">
                <div className="mb-2">
                  <span className="font-semibold">Initiator:</span>{" "}
                  <Address address={ouijaDetails.initiator} />
                </div>
                <p>
                  <span className="font-semibold">Started:</span>{" "}
                  {new Date(Number(ouijaDetails.startTime) * 1000).toLocaleString()}
                </p>
                <p>
                  <span className="font-semibold">Final Message:</span> {finalMessage || "Loading message..."}
                </p>
                <p>
                  <span className="font-semibold">Fragments Submitted:</span> {ouijaDetails.fragmentCount.toString()}
                </p>
              </div>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-2">Participants</h3>
              <div className="space-y-2">
                {participants.map((participant, index) => (
                  <div key={index}>
                    <Address address={participant} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          
          {/* NFT Minting Section */}
          {ouijaDetails.initiator === connectedAddress && (
            <div className="mt-8">
              <div className="divider"></div>
              <h3 className="text-xl font-semibold mb-4">Mint as NFT</h3>
              
              {hasNFT ? (
                <div className="alert alert-success">
                  <div>
                    <span>
                      This ouija board session has been minted as NFT #{ouijaDetails.nftTokenId?.toString() || "0"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="mb-4 text-center">
                    As the initiator of this ouija board session, you can mint it as an NFT to preserve it forever on the blockchain.
                  </div>
                  <button
                    className={`btn btn-primary ${isMinting ? "loading" : ""}`}
                    onClick={handleMintNFT}
                    disabled={isMinting}
                  >
                    {isMinting ? "Minting..." : "Mint as NFT"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
