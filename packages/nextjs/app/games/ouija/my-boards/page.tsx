"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { notification } from "~~/utils/scaffold-eth";
import { ArrowLeftIcon, FunnelIcon } from "@heroicons/react/24/outline";
import { Address, DebugPanel } from "~~/components/scaffold-eth";
import { useScaffoldReadContract, useScaffoldContract } from "~~/hooks/scaffold-eth";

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

// Define view modes
type ViewMode = "my" | "all";

export default function MyOuijaBoardsPage() {
  const router = useRouter();
  const { address: connectedAddress } = useAccount();
  
  const [myActiveOuija, setMyActiveOuija] = useState<OuijaDetails[]>([]);
  const [myFinalizedOuija, setMyFinalizedOuija] = useState<OuijaDetails[]>([]);
  const [allActiveOuija, setAllActiveOuija] = useState<OuijaDetails[]>([]);
  const [allFinalizedOuija, setAllFinalizedOuija] = useState<OuijaDetails[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("my");
  const [isLoading, setIsLoading] = useState(true);
  const [ouijaIdsToCheck, setOuijaIdsToCheck] = useState<bigint[]>([]);
  
  // Derived state for current view based on viewMode
  const activeOuija = viewMode === "my" ? myActiveOuija : allActiveOuija;
  const finalizedOuija = viewMode === "my" ? myFinalizedOuija : allFinalizedOuija;

  // Get the total number of ouija sessions from the contract
  const { data: ouijaCounter } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaCounter",
  });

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

  // Get the contract instance
  const { data: ouijaContract } = useScaffoldContract({
    contractName: "OuijaContract",
  });

  // Function to fetch ouija details
  const fetchOuijaDetails = async () => {
    if (!ouijaContract || ouijaIdsToCheck.length === 0) {
      console.log("Cannot fetch ouija details:", {
        hasContract: !!ouijaContract,
        hasAddress: !!connectedAddress,
        idsToCheck: ouijaIdsToCheck.length
      });
      setIsLoading(false); // Make sure we exit loading state even if we can't fetch
      return;
    }
    
    console.log("Starting to fetch ouija details for", ouijaIdsToCheck.length, "sessions");
    setIsLoading(true);
    
    try {
      const myActive: OuijaDetails[] = [];
      const myFinalized: OuijaDetails[] = [];
      const allActive: OuijaDetails[] = [];
      const allFinalized: OuijaDetails[] = [];
      
      // Process each ouija ID
      for (const id of ouijaIdsToCheck) {
        try {
          console.log(`Fetching details for ouija ID: ${id}`);
          
          // Use a try-catch for each individual contract call to prevent one failure from stopping everything
          let details: [string, string, bigint, bigint, boolean, bigint] | null = null;
          let hasJoined = false;
          let hasSubmitted = false;
          
          try {
            // Get ouija details
            details = await ouijaContract.read.getOuijaDetails([id]) as [string, string, bigint, bigint, boolean, bigint];
            console.log(`Got details for ouija ID ${id}:`, details);
          } catch (detailsError) {
            console.error(`Error fetching details for ouija ${id}:`, detailsError);
            continue; // Skip to next ID if we can't get details
          }
          
          // Only check join status if we have a connected address
          if (connectedAddress) {
            try {
              // Check if user has joined this ouija
              hasJoined = await ouijaContract.read.hasJoinedOuija([id, connectedAddress]) as boolean;
              console.log(`User has joined ouija ${id}: ${hasJoined}`);
            } catch (joinError) {
              console.error(`Error checking join status for ouija ${id}:`, joinError);
              // Continue with hasJoined = false
            }
            
            try {
              // Check if user has submitted a fragment
              hasSubmitted = hasJoined ? await ouijaContract.read.hasSubmittedFragment([id, connectedAddress]) as boolean : false;
              console.log(`User has submitted fragment for ouija ${id}: ${hasSubmitted}`);
            } catch (submitError) {
              console.error(`Error checking submission status for ouija ${id}:`, submitError);
              // Continue with hasSubmitted = false
            }
          }
          
          // Only proceed if we have valid details
          if (details) {
            // Format the ouija details
            const ouijaDetails: OuijaDetails = {
              id: id.toString(),
              question: details[0],
              initiator: details[1],
              participantCount: details[2].toString(),
              fragmentCount: details[3].toString(),
              finalized: details[4],
              startTime: details[5].toString(),
              hasJoined,
              hasSubmitted
            };
            
            console.log(`Processing ouija ${id} details:`, ouijaDetails);
            
            // Add to appropriate arrays
            if (details[4]) { // If finalized
              allFinalized.push(ouijaDetails);
              if (hasJoined) {
                myFinalized.push(ouijaDetails);
              }
            } else { // If active
              allActive.push(ouijaDetails);
              if (hasJoined) {
                myActive.push(ouijaDetails);
              }
            }
          }
        } catch (error) {
          console.error(`Error processing ouija ${id}:`, error);
          // Continue to next ID
        }
      }
      
      // Update state with fetched data
      setMyActiveOuija(myActive);
      setMyFinalizedOuija(myFinalized);
      setAllActiveOuija(allActive);
      setAllFinalizedOuija(allFinalized);
    } catch (error) {
      console.error("Error fetching ouija details:", error);
      notification.error("Failed to fetch ouija details");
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
  }, [ouijaIdsToCheck.length, ouijaContract?.address, connectedAddress, viewMode]);

  // Function to handle view mode toggle
  const toggleViewMode = () => {
    setViewMode(prev => prev === "my" ? "all" : "my");
  };
  
  // Get contract owner
  const { data: ownerAddress } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "owner",
  });

  return (
    <div className="container mx-auto p-4 max-w-5xl">
      <div className="flex items-center mb-6">
        <Link href="/games/ouija" className="mr-4">
          <ArrowLeftIcon className="h-6 w-6 text-primary" />
        </Link>
        <h1 className="text-4xl font-bold vhs-effect">My Ouija Boards</h1>
      </div>
      
      {/* View mode toggle */}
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
          <p>View Mode: {viewMode}</p>
          <p>My Active Boards: {myActiveOuija.length}</p>
          <p>My Finalized Boards: {myFinalizedOuija.length}</p>
          <p>All Active Boards: {allActiveOuija.length}</p>
          <p>All Finalized Boards: {allFinalizedOuija.length}</p>
        </DebugPanel>
        
        <button 
          onClick={toggleViewMode}
          className="btn btn-sm btn-outline flex items-center gap-2"
        >
          <FunnelIcon className="h-4 w-4" />
          {viewMode === "my" ? "Show All Ouija Boards" : "Show My Ouija Boards"}
        </button>
      </div>
      
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <span className="loading loading-spinner loading-lg text-primary"></span>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Ouija Boards */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4 vhs-effect">ACTIVE OUIJA BOARD SESSIONS</h2>
            
            {/* Debug info */}
            <div className="alert alert-info mb-4">
              <div>
                <h3 className="font-bold">Debug Info:</h3>
                <p>Counter: {ouijaCounter?.toString() || 'undefined'}</p>
                <p>IDs to check: {ouijaIdsToCheck.length}</p>
                <p>View mode: {viewMode}</p>
                <p>My Active: {myActiveOuija.length}</p>
                <p>All Active: {allActiveOuija.length}</p>
                <p>Current Active: {activeOuija.length}</p>
              </div>
            </div>
            
            {activeOuija.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeOuija.map((ouija) => (
                  <div key={ouija.id} className="card bg-base-200 shadow-xl">
                    <div className="card-body">
                      <h3 className="card-title text-primary">{ouija.question}</h3>
                      <div className="space-y-2">
                        <p>
                          <span className="font-semibold">Initiator:</span>{" "}
                          <Address address={ouija.initiator} />
                        </p>
                        <p>
                          <span className="font-semibold">Participants:</span> {ouija.participantCount}
                        </p>
                        <p>
                          <span className="font-semibold">Fragments Submitted:</span> {ouija.fragmentCount}
                        </p>
                        <p>
                          <span className="font-semibold">Started:</span>{" "}
                          {new Date(Number(ouija.startTime) * 1000).toLocaleString()}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {ouija.hasJoined ? (
                            <span className="badge badge-success">Joined</span>
                          ) : (
                            <span className="badge badge-outline">Not Joined</span>
                          )}
                          {ouija.hasSubmitted ? (
                            <span className="badge badge-info">Fragment Submitted</span>
                          ) : ouija.hasJoined ? (
                            <span className="badge badge-warning">Fragment Not Submitted</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="card-actions justify-end mt-4">
                        <button
                          className="btn btn-primary"
                          onClick={() => router.push(`/games/ouija/ritual/${ouija.id}`)}
                        >
                          View Ouija Board
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert">
                <div>
                  <span>
                    {viewMode === "my" 
                      ? "You haven't joined any active ouija boards yet." 
                      : "There are no active ouija boards at the moment."}
                  </span>
                </div>
              </div>
            )}
          </div>
          
          {/* Finalized Ouija Boards */}
          <div>
            <h2 className="text-2xl font-bold mb-4 vhs-effect">Finalized Ouija Boards</h2>
            {finalizedOuija.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {finalizedOuija.map((ouija) => (
                  <div key={ouija.id} className="card bg-base-200 shadow-xl">
                    <div className="card-body">
                      <h3 className="card-title text-primary">{ouija.question}</h3>
                      <div className="space-y-2">
                        <p>
                          <span className="font-semibold">Initiator:</span>{" "}
                          <Address address={ouija.initiator} />
                        </p>
                        <p>
                          <span className="font-semibold">Participants:</span> {ouija.participantCount}
                        </p>
                        <p>
                          <span className="font-semibold">Fragments Submitted:</span> {ouija.fragmentCount}
                        </p>
                        <p>
                          <span className="font-semibold">Started:</span>{" "}
                          {new Date(Number(ouija.startTime) * 1000).toLocaleString()}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          <span className="badge badge-success">Finalized</span>
                          {ouija.hasJoined && <span className="badge badge-info">Participated</span>}
                        </div>
                      </div>
                      <div className="card-actions justify-end mt-4">
                        <button
                          className="btn btn-primary"
                          onClick={() => router.push(`/games/ouija/finalized/${ouija.id}`)}
                        >
                          View Result
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert">
                <div>
                  <span>
                    {viewMode === "my" 
                      ? "You haven't participated in any finalized ouija boards yet." 
                      : "There are no finalized ouija boards yet."}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
