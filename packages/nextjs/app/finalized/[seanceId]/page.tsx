"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { Address } from "~~/components/scaffold-eth";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";
import { notification } from "~~/utils/scaffold-eth";

interface SeanceDetails {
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

export default function FinalizedSeancePage() {
  const params = useParams();
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { address } = useAccount();
  const { seanceId } = params;
  const seanceIdBigInt = seanceId ? BigInt(seanceId as string) : BigInt(0);

  const [seanceDetails, setSeanceDetails] = useState<SeanceDetails | null>(null);
  const [participants, setParticipants] = useState<string[]>([]);
  const [hasNFT, setHasNFT] = useState(false);

  // Get seance details
  const { data: seanceData, isLoading: isLoadingDetails } = useScaffoldReadContract({
    contractName: "SeanceContract",
    functionName: "getSeanceDetails", // Updated to match contract function name
    args: [seanceIdBigInt],
  });

  // Get participants
  const { data: participantsData, isLoading: isLoadingParticipants } = useScaffoldReadContract({
    contractName: "SeanceContract",
    functionName: "getParticipants",
    args: [seanceIdBigInt],
  });

  // Get finalized message
  const { data: finalizedMessage, isLoading: isLoadingMessage } = useScaffoldReadContract({
    contractName: "SeanceContract",
    functionName: "combineFragments", // Updated to match contract function name
    args: [seanceIdBigInt],
  });

  // Check if NFT was minted
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { data: nftData, isLoading } = useScaffoldReadContract({
    contractName: "SeanceContract",
    functionName: "seances", // Updated to access seances mapping directly
    args: [seanceIdBigInt],
  });

  // Update local state when contract data changes
  useEffect(() => {
    if (seanceData) {
      // Handle the contract return data with proper typing
      // The getSeanceDetails function returns [question, initiator, participantCount, fragmentCount, finalized, startTime]
      const question = seanceData[0];
      const initiator = seanceData[1];
      const participantCount = seanceData[2];
      const fragmentCount = seanceData[3];
      const finalized = seanceData[4];
      const startTime = seanceData[5];
      
      console.log("Seance details from contract:", {
        question, initiator, participantCount, fragmentCount, finalized, startTime
      });
      
      // Create the seance details object with proper types
      setSeanceDetails({
        id: seanceIdBigInt,
        question,
        initiator,
        participantCount,
        fragmentCount,
        finalized,
        startTime,
        finalMessage: typeof finalizedMessage === 'string' ? finalizedMessage : '',
        nftAddress: "0x0000000000000000000000000000000000000000", // Default value
        nftTokenId: BigInt(0), // Default value
      });
      
      // Check if NFT was minted using seances mapping data
      if (nftData) {
        // Update NFT information if available
        const nftAddress = typeof nftData[0] === 'string' ? nftData[0] : "0x0000000000000000000000000000000000000000";
        const nftTokenId = typeof nftData[1] === 'bigint' ? nftData[1] : BigInt(0);
        
        setSeanceDetails(prev => {
          if (!prev) return null;
          return {
            ...prev,
            nftAddress,
            nftTokenId
          };
        });
        
        if (nftAddress !== "0x0000000000000000000000000000000000000000") {
          setHasNFT(true);
        }
      }
    }
  }, [seanceData, finalizedMessage, nftData, seanceIdBigInt]);

  // Update participants when data changes
  useEffect(() => {
    if (participantsData && Array.isArray(participantsData)) {
      setParticipants(participantsData);
    }
  }, [participantsData]);

  // Redirect if seance is not finalized
  useEffect(() => {
    // Only redirect if we have confirmed data and the seance is definitely not finalized
    if (seanceDetails && seanceData && !seanceData[4] && !isLoadingDetails) {
      console.log("Redirecting to ritual page because seance is not finalized", { 
        seanceId, 
        finalized: seanceData[4],
        seanceDetails
      });
      notification.warning("This seance has not been finalized yet");
      router.push(`/ritual/${seanceId}`);
    }
  }, [seanceData, seanceDetails, isLoadingDetails, router, seanceId]);

  // Handle view NFT click
  const viewNFT = () => {
    if (hasNFT && seanceDetails) {
      // Redirect to NFT page or open in block explorer
      // This could be expanded to show the NFT directly or link to a marketplace
      window.open(`https://sepolia.etherscan.io/token/${seanceDetails.nftAddress}?a=${seanceDetails.nftTokenId}`, "_blank");
    }
  };

  if (isLoadingDetails || isLoadingParticipants || isLoadingMessage) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-2xl">Loading seance results...</div>
      </div>
    );
  }

  if (!seanceDetails) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="text-2xl mb-4">Seance not found</div>
        <button
          className="btn btn-primary"
          onClick={() => router.push("/")}
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 py-8 max-w-3xl">
      <div className="flex items-center mb-6">
        <button
          onClick={() => router.push("/")}
          className="btn btn-circle btn-ghost mr-4"
        >
          <ArrowLeftIcon className="h-6 w-6" />
        </button>
        <h1 className="text-3xl font-bold">Finalized Seance</h1>
      </div>

      <div className="card bg-base-200 shadow-xl mb-8">
        <div className="card-body">
          <h2 className="card-title text-2xl mb-2">The Question</h2>
          <p className="text-xl italic mb-6">&ldquo;{seanceDetails.question}&rdquo;</p>
          
          <h2 className="card-title text-2xl mb-2">The Answer</h2>
          <div className="bg-base-300 p-6 rounded-lg mb-6">
            <p className="text-xl">{seanceDetails.finalMessage}</p>
          </div>
          
          <div className="divider"></div>
          
          <div className="flex flex-col md:flex-row justify-between">
            <div>
              <h3 className="text-lg font-semibold mb-2">Initiated by</h3>
              <Address address={seanceDetails.initiator} />
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Participants</h3>
              <div className="badge badge-primary">{seanceDetails.participantCount.toString()}</div>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-2">Date</h3>
              <div>{new Date(Number(seanceDetails.startTime) * 1000).toLocaleDateString()}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Participants list */}
      <div className="card bg-base-200 shadow-xl mb-8">
        <div className="card-body">
          <h2 className="card-title text-xl mb-4">Participants</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {participants.map((participant, index) => (
              <div key={index} className="flex items-center">
                <div className="avatar placeholder mr-2">
                  <div className="bg-neutral text-neutral-content rounded-full w-8">
                    <span>{index + 1}</span>
                  </div>
                </div>
                <Address address={participant} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* NFT Section */}
      {hasNFT && (
        <div className="card bg-base-200 shadow-xl mb-8">
          <div className="card-body">
            <h2 className="card-title text-xl mb-4">Seance NFT</h2>
            <p className="mb-4">
              This seance has been immortalized as an NFT! The collective wisdom of the participants has been preserved on the blockchain.
            </p>
            <div className="card-actions justify-end">
              <button onClick={viewNFT} className="btn btn-primary">
                View NFT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
