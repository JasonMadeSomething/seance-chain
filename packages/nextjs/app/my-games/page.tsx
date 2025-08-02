"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldContract } from "~~/hooks/scaffold-eth";
import { Address, DebugPanel } from "~~/components/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";
import { ArrowLeftIcon, FunnelIcon } from "@heroicons/react/24/outline";

// Define the ouija details interface
interface OuijaDetails {
  id: string;
  question: string;
  initiator: string;
  participantCount: string;
  fragmentCount: string;
  finalized: boolean;
  startTime: string;
  hasJoined: boolean;
  hasSubmitted: boolean;
}

const MyGames = () => {
  const { address: connectedAddress } = useAccount();
  const [activeGames, setActiveGames] = useState<OuijaDetails[]>([]);
  const [historicalGames, setHistoricalGames] = useState<OuijaDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAllGames, setShowAllGames] = useState(false);
  const [ouijaIdsToCheck, setOuijaIdsToCheck] = useState<bigint[]>([]);

  // Get contract instance
  const { data: ouijaContract } = useScaffoldContract({
    contractName: "OuijaContract",
  });

  // Get ouija counter
  const { data: ouijaCounter } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaCounter",
  });
  
  // Get contract owner
  const { data: ownerAddress } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "owner",
  });
  
  // Owner check is now handled by the DebugPanel component

  // Prepare ouija IDs to check once we have the counter
  useEffect(() => {
    console.log("ouijaCounter useEffect triggered, counter:", ouijaCounter);
    if (ouijaCounter !== undefined) {
      console.log("Ouija counter from contract:", ouijaCounter);
      console.log("Ouija counter type:", typeof ouijaCounter);
      
      // Force convert to number safely
      let counterNumber: number;
      try {
        counterNumber = Number(ouijaCounter);
        console.log("Ouija counter as number:", counterNumber);
      } catch (error) {
        console.error("Error converting ouijaCounter to number:", error);
        counterNumber = 0;
      }
      
      // Create array of IDs
      const ids: bigint[] = [];
      for (let i = 0; i < counterNumber; i++) {
        ids.push(BigInt(i));
      }
      console.log("Ouija IDs to check:", ids);
      setOuijaIdsToCheck(ids);
    } else {
      console.log("Ouija counter is undefined");
    }
  }, [ouijaCounter]);

  // Function to fetch ouija details
  const fetchOuijaDetails = async () => {
    if (!ouijaContract || ouijaIdsToCheck.length === 0) {
      console.log("Cannot fetch ouija details:", {
        hasContract: !!ouijaContract,
        hasAddress: !!connectedAddress,
        idsToCheck: ouijaIdsToCheck.length
      });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const activeGamesArray: OuijaDetails[] = [];
    const historicalGamesArray: OuijaDetails[] = [];

    try {
      // Process ouija IDs in batches to reduce UI updates
      const batchSize = 5;
      const batches = Math.ceil(ouijaIdsToCheck.length / batchSize);
      
      for (let b = 0; b < batches; b++) {
        const batchStart = b * batchSize;
        const batchEnd = Math.min((b + 1) * batchSize, ouijaIdsToCheck.length);
        const batchIds = ouijaIdsToCheck.slice(batchStart, batchEnd);
        
        // Process all IDs in the batch concurrently
        const batchPromises = batchIds.map(async (id) => {
          try {
            if (!ouijaContract) return null;
            
            // Get ouija details - explicitly type the return value
            const details = await ouijaContract.read.getOuijaDetails([BigInt(id)]) as [string, string, boolean, bigint, bigint, bigint];
            
            // Check if user has joined this ouija (if in "My Games" mode)
            let hasJoined = true;
            let hasSubmitted = false;
            
            // Only check join status if we have a connected address
            if (!showAllGames && connectedAddress) {
              try {
                if (!ouijaContract) return null;
                hasJoined = await ouijaContract.read.hasJoinedOuija([BigInt(id), connectedAddress]) as boolean;
              } catch (error) {
                console.error(`Error checking if user joined ouija ${id}:`, error);
                hasJoined = false;
              }
              
              if (hasJoined) {
                try {
                  if (!ouijaContract) return null;
                  hasSubmitted = await ouijaContract.read.hasSubmittedFragment([BigInt(id), connectedAddress]) as boolean;
                } catch (error) {
                  console.error(`Error checking if user submitted fragment for ouija ${id}:`, error);
                }
              }
            }
            
            // Convert all BigInt values to strings to avoid serialization issues
            const ouijaDetails: OuijaDetails = {
              id: id.toString(),
              question: details[0],
              initiator: details[1],
              finalized: details[2],
              participantCount: Number(details[3]).toString(),
              fragmentCount: Number(details[4]).toString(),
              startTime: details[5].toString(),
              hasJoined,
              hasSubmitted
            };

            return ouijaDetails;
          } catch (error) {
            console.error(`Error fetching details for ouija ${id}:`, error);
            return null;
          }
        });
        
        // Wait for all promises in this batch to resolve
        const batchResults = await Promise.all(batchPromises);
        
        // Filter out nulls and categorize results
        batchResults.forEach((result: OuijaDetails | null) => {
          if (result) {
            if (result.finalized) {
              historicalGamesArray.push(result);
            } else {
              activeGamesArray.push(result);
            }
          }
        });
      }

      // Set state only once at the end to prevent multiple re-renders
      setActiveGames(activeGamesArray);
      setHistoricalGames(historicalGamesArray);
    } catch (error) {
      console.error("Error fetching ouija details:", error);
      notification.error("Failed to fetch games. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };
  
  // Fetch ouija details when IDs are available - only when dependencies truly change
  useEffect(() => {
    console.log("useEffect for fetchOuijaDetails triggered with:", {
      idsCount: ouijaIdsToCheck?.length || 0,
      hasContract: !!ouijaContract,
      hasAddress: !!connectedAddress
    });
    
    // Prevent unnecessary re-renders by using a ref to track if we've already fetched
    const controller = new AbortController();
    fetchOuijaDetails();
    
    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouijaIdsToCheck.length, ouijaContract?.address, connectedAddress, showAllGames]);

  // Debug panel is now handled by the DebugPanel component

  const toggleView = () => {
    setShowAllGames(!showAllGames);
  };

  if (!connectedAddress) {
    return (
      <div className="flex flex-col items-center pt-10">
        <div className="px-5 w-full max-w-3xl">
          <h1 className="text-4xl font-bold text-center vhs-text">My Games</h1>
          <div className="mt-8 text-center">
            <p className="text-lg mb-4">Please connect your wallet to view your games.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center mb-6">
        <Link href="/" className="mr-4">
          <ArrowLeftIcon className="h-6 w-6 text-primary" />
        </Link>
        <h1 className="text-3xl font-bold vhs-effect">{showAllGames ? "ALL GAMES" : "MY GAMES"}</h1>
      </div>
      
      {/* Debug info */}
      <div className="flex justify-between items-center mb-4">
        <DebugPanel 
          title="Debug Info" 
          buttonText="Debug Info"
          regularUserContent={null}
        >
          <p>Contract Address: {ouijaContract?.address || 'undefined'}</p>
          <p>Connected Address: {connectedAddress || 'not connected'}</p>
          <p>Owner Address: {ownerAddress || 'undefined'}</p>
          <p>Total Ouija Boards: {ouijaCounter?.toString() || '0'}</p>
          <p>IDs to check: {ouijaIdsToCheck.length}</p>
          <p>View mode: {showAllGames ? 'all' : 'my'}</p>
          <p>Active games: {activeGames.length}</p>
          <p>Historical games: {historicalGames.length}</p>
        </DebugPanel>
        
        <button 
          onClick={toggleView}
          className="btn btn-sm btn-outline flex items-center gap-2"
        >
          <FunnelIcon className="h-4 w-4" />
          {showAllGames ? "Show My Games" : "Show All Games"}
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center">
          <span className="loading loading-dots loading-lg"></span>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Games */}
          <div>
            <h2 className="text-2xl font-bold mb-4 vhs-effect">ACTIVE GAMES</h2>
            {activeGames.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeGames.map((game) => (
                  <div key={game.id} className="card bg-base-200 shadow-xl">
                    <div className="card-body">
                      <h3 className="card-title">Question: {game.question}</h3>
                      <div className="mb-2">Initiated by: <Address address={game.initiator} /></div>
                      <p>Participants: {game.participantCount}</p>
                      <p>Fragments: {game.fragmentCount}</p>
                      <div className="card-actions justify-end mt-4">
                        <Link href={`/games/ouija/ritual/${game.id}`} className="btn btn-primary">
                          View Game
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="stroke-info shrink-0 w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                <span>No active games found.</span>
              </div>
            )}
          </div>

          {/* Historical Games */}
          <div>
            <h2 className="text-2xl font-bold mb-4 vhs-effect">HISTORICAL GAMES</h2>
            {historicalGames.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {historicalGames.map((game) => (
                  <div key={game.id} className="card bg-base-200 shadow-xl">
                    <div className="card-body">
                      <h3 className="card-title">Question: {game.question}</h3>
                      <div className="mb-2">Initiated by: <Address address={game.initiator} /></div>
                      <p>Participants: {game.participantCount}</p>
                      <p>Fragments: {game.fragmentCount}</p>
                      <div className="card-actions justify-end mt-4">
                        <Link href={`/games/ouija/finalized/${game.id}`} className="btn btn-secondary">
                          View Results
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="stroke-info shrink-0 w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                <span>No historical games found.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyGames;
