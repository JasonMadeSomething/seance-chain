"use client";

import Link from "next/link";
import type { NextPage } from "next";
import { useAccount } from "wagmi";
import { SparklesIcon, QuestionMarkCircleIcon } from "@heroicons/react/24/outline";
import { Address, Balance } from "~~/components/scaffold-eth";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

const Home: NextPage = () => {
  const { address: connectedAddress } = useAccount();

  // Fetch the ouija fee from the contract
  const { data: ouijaFee } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "ouijaFee",
  });

  // Format the fee for display
  const formattedFee = ouijaFee ? `${Number(ouijaFee) / 10**18} ETH` : "0.001 ETH";

  return (
    <div className="flex items-center flex-col grow pt-10">
      <div className="px-5 w-full max-w-4xl">
        <h1 className="text-center">
          <span className="block text-2xl mb-2">Welcome to</span>
          <span className="block text-4xl font-bold vhs-text">HAUNTED ARCADE</span>
        </h1>
        <p className="text-center text-lg mt-4 mb-8">
          A haunted arcade of blockchain-powered paranormal experiences
        </p>
        
        {connectedAddress ? (
          <div className="flex justify-center items-center space-x-2 flex-col mb-8">
            <p className="font-medium">Connected as:</p>
            <Address address={connectedAddress} />
            <Balance address={connectedAddress} />
          </div>
        ) : (
          <div className="text-center mb-8">
            <p className="font-medium">Please connect your wallet to play</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {/* Ouija Board Game Card */}
          <div className="card bg-base-100 shadow-xl hover:shadow-2xl transition-all">
            <figure className="px-6 pt-6">
              <div className="w-full h-48 bg-base-300 rounded-xl flex items-center justify-center">
                <SparklesIcon className="h-24 w-24 opacity-50" />
              </div>
            </figure>
            <div className="card-body">
              <h2 className="card-title">Ouija Board</h2>
              <p>Commune with spirits through a collaborative message board</p>
              <p className="text-sm opacity-70 mt-2">Fee: {formattedFee}</p>
            </div>
            <div className="card-actions justify-center pb-6">
              <Link href="/games/ouija" className="btn btn-primary">
                Play Ouija Board
              </Link>
            </div>
          </div>
          
          {/* Coming Soon Game Card */}
          <div className="card bg-base-100 shadow-xl">
            <figure className="px-6 pt-6">
              <div className="w-full h-48 bg-base-300 rounded-xl flex items-center justify-center">
                <QuestionMarkCircleIcon className="h-24 w-24 opacity-50" />
              </div>
            </figure>
            <div className="card-body">
              <h2 className="card-title">Coming Soon: Magic 8-Ball</h2>
              <p>Ask the spirits a yes/no question and receive their wisdom</p>
              <p className="text-sm opacity-70 mt-2">Fee: TBD</p>
            </div>
            <div className="card-actions justify-center pb-6">
              <button className="btn btn-disabled">
                Ask the 8-Ball
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12">
          <div className="flex justify-center gap-4 flex-col md:flex-row">
            <Link href="/my-games" className="btn btn-outline btn-secondary">
              My Games
            </Link>
            <Link href="#" className="btn btn-outline">
              Leaderboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
