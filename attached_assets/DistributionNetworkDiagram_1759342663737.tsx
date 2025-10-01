
import React from 'react';
import { GameWorld, GeneratedRegion } from '../types';

interface DiagramProps {
    gameWorld: GameWorld;
    regions: GeneratedRegion[];
}

// Helper function to remove suffixes for cleaner labels
const cleanLabel = (label: string) => label.replace(/ (Factory|Hub|Depot)$/i, '');

interface NodeProps {
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    label: string;
    products?: string[];
}

const Node: React.FC<NodeProps> = ({ x, y, width, height, color, label, products }) => {
    const cleanedLabel = cleanLabel(label);
    const words = cleanedLabel.split(' ');
    const shouldWrap = words.length > 1;

    return (
        <g transform={`translate(${x}, ${y})`}>
            {products && (
                <text x={width / 2} y={-14} textAnchor="middle" fontFamily="sans-serif" fontSize="12" fill="#374151">
                    {products.map((line, index) => (
                        <tspan key={index} x={width / 2} dy={index === 0 ? 0 : '1.2em'}>{line}</tspan>
                    ))}
                </text>
            )}
            <rect width={width} height={height} fill={color} rx="4" />
            <text x={width / 2} y={height / 2} textAnchor="middle" fill="white" fontSize="14" fontWeight="bold" fontFamily="sans-serif">
                {shouldWrap ? (
                    <>
                        <tspan x={width / 2} dy="-0.4em">{words[0]}</tspan>
                        <tspan x={width / 2} dy="1.2em">{words.slice(1).join(' ')}</tspan>
                    </>
                ) : (
                    <tspan dy=".3em">{cleanedLabel}</tspan>
                )}
            </text>
        </g>
    );
};


interface ArrowProps {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
}

const Arrow: React.FC<ArrowProps> = ({ x1, y1, x2, y2 }) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3b82f6" strokeWidth="2" markerEnd="url(#arrowhead)" />
);

interface VBarProps {
    y: number;
    height: number;
    color: string;
    label: string;
}

const VerticalCategoryBar: React.FC<VBarProps> = ({ y, height, color, label }) => {
    const x = 15;
    const centerY = y + height / 2;
    return (
        <g>
            <rect x={x - 10} y={y} width="20" height={height} fill={color} />
            <text
                x={x}
                y={centerY}
                transform={`rotate(-90, ${x}, ${centerY})`}
                textAnchor="middle"
                dy=".3em"
                fill="white"
                fontSize="16"
                fontWeight="bold"
                fontFamily="sans-serif"
                letterSpacing="2"
            >
                {label}
            </text>
        </g>
    );
};

const LegendItem: React.FC<{ x: number, y: number, color: string, label: string, description: string }> = ({ x, y, color, label, description }) => (
    <g transform={`translate(${x}, ${y})`}>
        <rect width="25" height="15" fill={color} />
        <text x="35" y="12" fontSize="14" fontWeight="bold">{label}:</text>
        <text x="105" y="12" fontSize="14" fill="#6b7280">{description}</text>
    </g>
);


export const DistributionNetworkDiagram: React.FC<DiagramProps> = ({ gameWorld, regions }) => {
    if (!gameWorld || regions.length < 2) {
        return <div>Loading diagram data...</div>;
    }

    const region1Name = regions[0].name;
    const region2Name = regions[1].name;
    const r1 = gameWorld.locations[region1Name];
    const r2 = gameWorld.locations[region2Name];
    const p = gameWorld.products;

    const colors = {
        factory: '#8d6e63', // Light olive-brown
        hub: '#6d4c41',     // Dark reddish-brown
        depot: '#455a64',   // Dark slate blue
    };

    const nodeWidth = 120;
    const nodeHeight = 50;

    // Layout coordinates adjusted to stretch the network and use more horizontal space
    const r1x = { f: 60, h: 260, d: 460 };
    const r2x = { f: 620, h: 820, d: 1020 };

    return (
        <svg viewBox="0 0 1200 720" fontFamily="sans-serif" aria-labelledby="diagram-title">
            <title id="diagram-title">Distribution Network Diagram</title>
            <defs>
                <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto">
                    <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
                </marker>
            </defs>

            {/* Main Title */}
            <text x="600" y="40" textAnchor="middle" fontSize="28" fontWeight="bold" fill="#1f2937">Distribution Network</text>
            
            {/* Vertical Category Bars */}
            <VerticalCategoryBar y={140} height={250} color="#3b82f6" label="PERSONAL CARE" />
            <VerticalCategoryBar y={400} height={250} color="#10b981" label="NUTRITION" />

            {/* Region 1: Novaria */}
            <g id="region1-group">
                <rect x="40" y="110" width="560" height="540" fill="none" stroke="#9ca3af" strokeDasharray="5,5" />
                <text x="320" y="135" textAnchor="middle" fontSize="20" fontWeight="bold">{region1Name}</text>
                
                {/* PC Quadrant */}
                <Node x={r1x.f} y={180} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r1.personalCareFactories[0]} products={[p.personalCare[0], p.personalCare[1]]} />
                <Node x={r1x.f} y={280} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r1.personalCareFactories[1]} products={[p.personalCare[0], p.personalCare[2]]} />
                <Node x={r1x.h} y={230} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r1.hubs[0]} />
                <Node x={r1x.d} y={160} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[0]} />
                <Node x={r1x.d} y={230} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[1]} />
                <Node x={r1x.d} y={300} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[2]} />
                <Arrow x1={r1x.f + nodeWidth} y1={205} x2={r1x.h} y2={255} />
                <Arrow x1={r1x.f + nodeWidth} y1={305} x2={r1x.h} y2={255} />
                <Arrow x1={r1x.h + nodeWidth} y1={255} x2={r1x.d} y2={185} />
                <Arrow x1={r1x.h + nodeWidth} y1={255} x2={r1x.d} y2={255} />
                <Arrow x1={r1x.h + nodeWidth} y1={255} x2={r1x.d} y2={325} />

                {/* Nutrition Quadrant (DUPLICATED NODES) */}
                <Node x={r1x.f} y={500} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r1.nutritionFactories[0]} products={[p.nutrition[0], p.nutrition[1], p.nutrition[2]]} />
                <Node x={r1x.h} y={500} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r1.hubs[0]} />
                <Node x={r1x.d} y={430} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[0]} />
                <Node x={r1x.d} y={500} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[1]} />
                <Node x={r1x.d} y={570} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r1.depots[2]} />
                <Arrow x1={r1x.f + nodeWidth} y1={525} x2={r1x.h} y2={525} />
                <Arrow x1={r1x.h + nodeWidth} y1={525} x2={r1x.d} y2={455} />
                <Arrow x1={r1x.h + nodeWidth} y1={525} x2={r1x.d} y2={525} />
                <Arrow x1={r1x.h + nodeWidth} y1={525} x2={r1x.d} y2={595} />
            </g>

            {/* Region 2: LalaLand */}
            <g id="region2-group">
                <rect x="600" y="110" width="560" height="540" fill="none" stroke="#9ca3af" strokeDasharray="5,5" />
                <text x="880" y="135" textAnchor="middle" fontSize="20" fontWeight="bold">{region2Name}</text>
                
                {/* PC Quadrant */}
                <Node x={r2x.f} y={180} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r2.personalCareFactories[0]} products={[p.personalCare[0], p.personalCare[1]]} />
                <Node x={r2x.f} y={280} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r2.personalCareFactories[1]} products={[p.personalCare[1], p.personalCare[2]]} />
                <Node x={r2x.h} y={180} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r2.hubs[0]} />
                <Node x={r2x.h} y={280} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r2.hubs[1]} />
                <Node x={r2x.d} y={160} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[0]} />
                <Node x={r2x.d} y={230} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[1]} />
                <Node x={r2x.d} y={300} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[2]} />
                <Arrow x1={r2x.f + nodeWidth} y1={205} x2={r2x.h} y2={205} />
                <Arrow x1={r2x.f + nodeWidth} y1={305} x2={r2x.h} y2={305} />
                <Arrow x1={r2x.h + nodeWidth} y1={205} x2={r2x.d} y2={185} />
                <Arrow x1={r2x.h + nodeWidth} y1={205} x2={r2x.d} y2={255} />
                <Arrow x1={r2x.h + nodeWidth} y1={305} x2={r2x.d} y2={255} />
                <Arrow x1={r2x.h + nodeWidth} y1={305} x2={r2x.d} y2={325} />

                {/* Nutrition Quadrant (DUPLICATED NODES) */}
                <Node x={r2x.f} y={500} {...{width: nodeWidth, height: nodeHeight}} color={colors.factory} label={r2.nutritionFactories[0]} products={[p.nutrition[0], p.nutrition[1], p.nutrition[2]]} />
                <Node x={r2x.h} y={460} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r2.hubs[0]} />
                <Node x={r2x.h} y={560} {...{width: nodeWidth, height: nodeHeight}} color={colors.hub} label={r2.hubs[1]} />
                <Node x={r2x.d} y={440} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[0]} />
                <Node x={r2x.d} y={510} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[1]} />
                <Node x={r2x.d} y={580} {...{width: nodeWidth, height: nodeHeight}} color={colors.depot} label={r2.depots[2]} />
                <Arrow x1={r2x.f + nodeWidth} y1={525} x2={r2x.h} y2={485} />
                <Arrow x1={r2x.f + nodeWidth} y1={525} x2={r2x.h} y2={585} />
                <Arrow x1={r2x.h + nodeWidth} y1={485} x2={r2x.d} y2={465} />
                <Arrow x1={r2x.h + nodeWidth} y1={485} x2={r2x.d} y2={535} />
                <Arrow x1={r2x.h + nodeWidth} y1={585} x2={r2x.d} y2={535} />
                <Arrow x1={r2x.h + nodeWidth} y1={585} x2={r2x.d} y2={605} />
            </g>

            {/* Redesigned Horizontal Legend at Bottom */}
            <g transform="translate(180, 680)">
                <LegendItem x={0} y={0} color={colors.factory} label="Factory" description="Production Only" />
                <LegendItem x={280} y={0} color={colors.hub} label="Hub" description="Inventory Only" />
                <LegendItem x={560} y={0} color={colors.depot} label="Depot" description="Inventory & Sales" />
            </g>
        </svg>
    );
};
