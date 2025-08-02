"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { hardhat } from "viem/chains";
import { Bars3Icon, Cog6ToothIcon } from "@heroicons/react/24/outline";
import { useAccount } from "wagmi";
import { FaucetButton, RainbowKitCustomConnectButton } from "~~/components/scaffold-eth";
import { useOutsideClick, useTargetNetwork } from "~~/hooks/scaffold-eth";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

type HeaderMenuLink = {
  label: string;
  href: string;
  icon?: React.ReactNode;
};

export const menuLinks: HeaderMenuLink[] = [
  {
    label: "Home",
    href: "/",
  },
  {
    label: "My Games",
    href: "/my-games",
  },
  {
    label: "Ouija Board",
    href: "/games/ouija",
  },
  {
    label: "Coming Soon",
    href: "#",
  },
];

export const ouijaBoardLinks: HeaderMenuLink[] = [
  {
    label: "Start New Board",
    href: "/games/ouija",
  },
  {
    label: "My Boards",
    href: "/games/ouija/my-boards",
  },
];

export const HeaderMenuLinks = () => {
  const pathname = usePathname();
  const { address: connectedAddress } = useAccount();
  const [isOwner, setIsOwner] = useState(false);
  
  // Get contract owner
  const { data: ownerAddress } = useScaffoldReadContract({
    contractName: "OuijaContract",
    functionName: "owner",
  });

  // Check if connected address is the owner
  useEffect(() => {
    if (connectedAddress && ownerAddress) {
      setIsOwner(connectedAddress.toLowerCase() === ownerAddress.toLowerCase());
    } else {
      setIsOwner(false);
    }
  }, [connectedAddress, ownerAddress]);

  return (
    <>
      {menuLinks.map(({ label, href, icon }) => {
        const isActive = pathname === href;
        
        // Special handling for Ouija Board with dropdown
        if (label === "Ouija Board") {
          const isOuijaActive = pathname.startsWith("/games/ouija");
          return (
            <li key={href} className="dropdown dropdown-hover">
              <div 
                className={`${isOuijaActive ? "bg-secondary shadow-md" : ""} 
                  hover:bg-secondary hover:shadow-md focus:!bg-secondary 
                  active:!text-neutral py-1.5 px-3 text-sm rounded-full 
                  gap-2 grid grid-flow-col cursor-pointer`}
              >
                {icon}
                <span>{label}</span>
              </div>
              {/* Added mt-0 to remove gap and added a pseudo-element to bridge the gap */}
              <ul className="dropdown-content z-[1] menu p-2 shadow bg-base-100 rounded-box w-52 mt-0 before:content-[''] before:absolute before:top-[-10px] before:left-0 before:w-full before:h-[10px] before:bg-transparent">
                {ouijaBoardLinks.map((link) => {
                  const isSubActive = pathname === link.href;
                  return (
                    <li key={link.href}>
                      <Link 
                        href={link.href}
                        className={isSubActive ? "active" : ""}
                      >
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        }
        
        // Regular menu items
        return (
          <li key={href}>
            <Link
              href={href}
              passHref
              className={`${
                isActive ? "bg-secondary shadow-md" : ""
              } hover:bg-secondary hover:shadow-md focus:!bg-secondary active:!text-neutral py-1.5 px-3 text-sm rounded-full gap-2 grid grid-flow-col`}
            >
              {icon}
              <span>{label}</span>
            </Link>
          </li>
        );
      })}
      
      {/* Admin link - only visible to contract owner */}
      {isOwner && (
        <li>
          <Link
            href="/admin"
            passHref
            className={`${
              pathname === "/admin" ? "bg-secondary shadow-md" : ""
            } hover:bg-secondary hover:shadow-md focus:!bg-secondary active:!text-neutral py-1.5 px-3 text-sm rounded-full gap-2 grid grid-flow-col`}
          >
            <Cog6ToothIcon className="h-4 w-4" />
            <span>Admin</span>
          </Link>
        </li>
      )}
    </>
  );
};

/**
 * Site header
 */
export const Header = () => {
  const { targetNetwork } = useTargetNetwork();
  const isLocalNetwork = targetNetwork.id === hardhat.id;

  const burgerMenuRef = useRef<HTMLDetailsElement>(null);
  useOutsideClick(burgerMenuRef, () => {
    burgerMenuRef?.current?.removeAttribute("open");
  });

  return (
    <div className="sticky lg:static top-0 navbar bg-base-100 min-h-0 shrink-0 justify-between z-20 shadow-md shadow-secondary px-0 sm:px-2">
      <div className="navbar-start w-auto lg:w-1/2">
        <details className="dropdown" ref={burgerMenuRef}>
          <summary className="ml-1 btn btn-ghost lg:hidden hover:bg-transparent">
            <Bars3Icon className="h-1/2" />
          </summary>
          <ul
            className="menu menu-compact dropdown-content mt-3 p-2 shadow-sm bg-base-100 rounded-box w-52"
            onClick={() => {
              burgerMenuRef?.current?.removeAttribute("open");
            }}
          >
            <HeaderMenuLinks />
          </ul>
        </details>
        <Link href="/" passHref className="hidden lg:flex items-center gap-2 ml-4 mr-6 shrink-0">
          <div className="flex relative w-10 h-10">
            <Image alt="SeanceChain logo" className="cursor-pointer" fill src="/favicon.svg" />
          </div>
          <div className="flex flex-col">
            <span className="vhs-text text-xl font-bold leading-tight tracking-wider">SEANCE CHAIN</span>
            <span className="text-xs glitch-text">Haunted Rituals on the Blockchain</span>
          </div>
        </Link>
        <ul className="hidden lg:flex lg:flex-nowrap menu menu-horizontal px-1 gap-2">
          <HeaderMenuLinks />
        </ul>
      </div>
      <div className="navbar-end grow mr-4">
        <RainbowKitCustomConnectButton />
        {isLocalNetwork && <FaucetButton />}
      </div>
    </div>
  );
};
