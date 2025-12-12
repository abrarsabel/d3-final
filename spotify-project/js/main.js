// Global variables
let allData = [];
let filteredData = [];
let allArtists = [];

// Load and initialize data
d3.csv("data/track_data_final.csv").then(function(data) {
    console.log("Data loaded successfully!");
    console.log("Number of tracks:", data.length);
    
    // Clean and transform data
    allData = data.map(function(d) {
        // Convert numbers
        d.track_popularity = +d.track_popularity;
        d.track_duration_ms = +d.track_duration_ms;
        d.artist_followers = +d.artist_followers;
        d.artist_popularity = +d.artist_popularity;
        
        // Transformations
        d.duration_minutes = d.track_duration_ms / 60000;
        
        // Extract year
        if (d.album_release_date) {
            const date = new Date(d.album_release_date);
            d.year = !isNaN(date.getTime()) ? date.getFullYear() : null;
        }
        
        if (d.artist_genres && d.artist_genres.includes(',')) {
            d.primary_genre = d.artist_genres.split(',')[0].trim();
        } else {
            d.primary_genre = d.artist_genres;
        }
        
        return d;
    }).filter(d => d.year && d.year >= 2000 && d.year <= 2025);
    
    console.log("Valid data points:", allData.length);
    
    // Initialize
    filteredData = allData;
    allArtists = [...new Set(allData.map(d => d.artist_name).filter(Boolean))].sort();
    console.log("Total unique artists:", allArtists.length);
    
    updateDataInfo();
    initializeSearch();
    
    // Create all charts
    createLineChart();
    createScatterPlot();
    createHistogram();
    createGenreChart();
});

function updateDataInfo() {
    d3.select("#total-tracks").text(allData.length);

    const filterStatus = d3.select("#current-filter");
    if (filteredData.length === allData.length) {
        filterStatus.text("Showing: All artists");
    } else {
        const uniqueArtists = [...new Set(filteredData.map(d => d.artist_name))];
        filterStatus.text(`Showing: ${uniqueArtists.length} artist(s)`);
    }
}


function initializeSearch() {
    const searchInput = d3.select("#artist-search");
    const clearButton = d3.select("#clear-search");
    
    searchInput.on("input", debounce(function() {
        const searchTerm = this.value.toLowerCase().trim();
        filterBySearch(searchTerm);
    }, 300));
    
    function debounce(func, delay) {
        let timeout;
        return function() {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, arguments), delay);
        };
    }
    
    clearButton.on("click", function() {
        searchInput.property("value", "");
        filterBySearch("");
    });
    
    searchInput.on("keydown", function(event) {
        if (event.key === "Escape") {
            searchInput.property("value", "");
            filterBySearch("");
        }
    });
    
    
    const exampleArtist = allArtists[Math.floor(Math.random() * allArtists.length)];
    searchInput.attr("placeholder", `Search for an artist (e.g., ${exampleArtist})`);
}
// Filter data based on search term
function filterBySearch(searchTerm) {
    if (!searchTerm) {
        filteredData = allData;
    } else {
        filteredData = allData.filter(d => 
            d.artist_name && d.artist_name.toLowerCase().includes(searchTerm)
        );
        
        if (filteredData.length === 0) {
            filteredData = allData.filter(d => 
                d.artist_name && d.artist_name.toLowerCase().indexOf(searchTerm) !== -1
            );
        }
    }
    
    console.log(`Filtered to ${filteredData.length} tracks for search: "${searchTerm}"`);
    updateAllCharts();
    updateDataInfo();
    updateSearchSuggestions(searchTerm);
}

function updateSearchSuggestions(searchTerm) {
    const suggestionsDiv = d3.select("#suggestions");
    suggestionsDiv.html("").style("display", "none");

    if (!searchTerm || searchTerm.length < 2) return;

    const matches = allArtists
        .filter(artist => artist.toLowerCase().includes(searchTerm.toLowerCase()))
        .slice(0, 8); 

    if (matches.length === 0) return;

    suggestionsDiv.style("display", "block");

    suggestionsDiv.selectAll(".suggestion-item")
        .data(matches)
        .enter()
        .append("div")
        .attr("class", "suggestion-item")
        .text(d => d)
        .on("click", function(event, d) {
            d3.select("#artist-search").property("value", d);
            suggestionsDiv.html("").style("display", "none");
            filterBySearch(d.toLowerCase());
        })
        .on("mouseover", function() {
            suggestionsDiv.selectAll(".suggestion-item").classed("highlighted", false);
            d3.select(this).classed("highlighted", true);
        });
}

function updateAllCharts() {
    createLineChart();
    createScatterPlot();
    createHistogram();
    createGenreChart();
}


// 1. Line Chart - Average Popularity by Year
function createLineChart() {
    const container = d3.select("#line-chart");
    container.html("");
    
    const margin = { top: 20, right: 30, bottom: 50, left: 60 };
    const width = 800 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;
    
    const svg = container.append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);
    
    // Group data by year
    const yearlyData = d3.rollup(filteredData, 
        v => d3.mean(v, d => d.track_popularity),
        d => d.year
    );
    
    const dataArray = Array.from(yearlyData, ([year, popularity]) => ({
        year: +year,
        popularity: popularity
    })).sort((a, b) => a.year - b.year);
    
    if (dataArray.length === 0) {
        svg.append("text")
            .attr("x", width / 2)
            .attr("y", height / 2)
            .attr("text-anchor", "middle")
            .text("No data available");
        return;
    }
    
    // Scales
    const xScale = d3.scaleLinear()
        .domain(d3.extent(dataArray, d => d.year))
        .range([0, width])
        .nice();
    
    const yScale = d3.scaleLinear()
        .domain([0, 100])
        .range([height, 0])
        .nice();
    
    // Grid lines
    svg.append("g")
        .attr("class", "grid")
        .call(d3.axisLeft(yScale)
            .tickSize(-width)
            .tickFormat("")
        );
    
    // Line generator
    const line = d3.line()
        .x(d => xScale(d.year))
        .y(d => yScale(d.popularity))
        .curve(d3.curveMonotoneX);
    
    // Draw line
    svg.append("path")
        .datum(dataArray)
        .attr("fill", "none")
        .attr("stroke", "#1DB954")
        .attr("stroke-width", 3)
        .attr("d", line);
    
    // Draw points
    svg.selectAll(".point")
        .data(dataArray)
        .enter()
        .append("circle")
        .attr("cx", d => xScale(d.year))
        .attr("cy", d => yScale(d.popularity))
        .attr("r", 4)
        .attr("fill", "#1DB954")
        .attr("class", "point")
        .on("mouseover", function(event, d) {
            d3.select(this).attr("fill", "#191414");
            
            // Tooltip
            const tooltip = container.append("div")
                .attr("class", "tooltip")
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px");
            
            tooltip.html(`
                <strong>${d.year}</strong><br/>
                Popularity: ${d.popularity.toFixed(1)}/100
            `);
        })
        .on("mouseout", function() {
            d3.select(this).attr("fill", "#1DB954");
            container.selectAll(".tooltip").remove();
        });
    
    // Axes
    svg.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale).tickFormat(d3.format("d")));
    
    svg.append("g")
        .call(d3.axisLeft(yScale));
    
    // Labels
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height + 40)
        .attr("text-anchor", "middle")
        .attr("class", "axis-label")
        .text("Release Year");
    
    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2)
        .attr("y", -45)
        .attr("text-anchor", "middle")
        .attr("class", "axis-label")
        .text("Average Popularity (0-100)");
}

// 2. Scatter Plot 
function createScatterPlot() {
    const container = d3.select("#scatter-plot");
    container.html("");

    const margin = { top: 20, right: 30, bottom: 50, left: 60 };
    const width = 400 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = container.append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // Get unique artists with their stats
    const artistData = Array.from(d3.group(filteredData, d => d.artist_name), ([artist, tracks]) => ({
        artist,
        popularity: d3.mean(tracks, d => d.artist_popularity),
        followers: d3.mean(tracks, d => d.artist_followers) || 1,   
        trackCount: tracks.length
    }));

    if (artistData.length === 0) {
        svg.append("text")
            .attr("x", width/2)
            .attr("y", height/2)
            .attr("text-anchor", "middle")
            .text("No artist data");
        return;
    }

    // SAFE LOG SCALE 
    const xScale = d3.scaleLog()
        .domain([
            Math.max(1, d3.min(artistData, d => d.followers)),  
            d3.max(artistData, d => d.followers)
        ])
        .range([0, width])
        .nice();

    const yScale = d3.scaleLinear()
        .domain(d3.extent(artistData, d => d.popularity))
        .range([height, 0])
        .nice();

    // Draw points 
    svg.selectAll(".point")
        .data(artistData)
        .enter()
        .append("circle")
        .attr("cx", d => xScale(d.followers))
        .attr("cy", d => yScale(d.popularity))
        .attr("r", d => Math.sqrt(d.trackCount) * 2)
        .attr("fill", "#FF6B6B")
        .attr("opacity", 0.7)
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 1);
            // tooltip code (unchanged)
            const tooltip = container.append("div")
                .attr("class", "tooltip")
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px")
                .html(`<strong>${d.artist}</strong><br/>
                       Popularity: ${d.popularity.toFixed(1)}<br/>
                       Followers: ${d3.format(".2s")(d.followers)}<br/>
                       Tracks: ${d.trackCount}`);
        })
        .on("mouseout", function() {
            d3.select(this).attr("opacity", 0.7);
            container.selectAll(".tooltip").remove();
        });

    // X-axis (clean labels)
    svg.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale)
            .ticks(6)
            .tickValues([1e3, 1e4, 1e5, 1e6, 1e7, 1e8])
            .tickFormat(d => {
                if (d >= 1e9) return (d/1e9) + "B";
                if (d >= 1e6) return (d/1e6) + "M";
                if (d >= 1e3) return (d/1e3) + "K";
                return d;
            })
        )
        .selectAll("text")
            .style("font-size", "12px")
            .attr("dy", "12px");

    svg.append("g").call(d3.axisLeft(yScale));

    // Labels (unchanged)
    svg.append("text")
        .attr("x", width / 2).attr("y", height + 40)
        .attr("text-anchor", "middle").attr("class", "axis-label")
        .text("Artist Followers (log scale)");

    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2).attr("y", -45)
        .attr("text-anchor", "middle").attr("class", "axis-label")
        .text("Artist Popularity");
}

// 3. Genre Chart - Top Genres
function createGenreChart() {
    const container = d3.select("#genre-chart");
    container.html("");
    
    const margin = { top: 20, right: 30, bottom: 50, left: 80 };
    const width = 400 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;
    
    const svg = container.append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);
    
    // Count genres
    const genreCounts = d3.rollup(filteredData, 
        v => v.length,
        d => d.primary_genre
    );
    
    const genreArray = Array.from(genreCounts, ([genre, count]) => ({
        genre,
        count
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10); // Top 10 genres
    
    if (genreArray.length === 0) return;
    
    // Scales
    const yScale = d3.scaleBand()
        .domain(genreArray.map(d => d.genre))
        .range([0, height])
        .padding(0.2);
    
    const xScale = d3.scaleLinear()
        .domain([0, d3.max(genreArray, d => d.count)])
        .range([0, width]);
    
    // Draw bars
    svg.selectAll(".bar")
        .data(genreArray)
        .enter()
        .append("rect")
        .attr("y", d => yScale(d.genre))
        .attr("x", 0)
        .attr("height", yScale.bandwidth())
        .attr("width", d => xScale(d.count))
        .attr("fill", "#4ECDC4")
        .attr("class", "bar")
        .on("mouseover", function(event, d) {
            d3.select(this).attr("fill", "#FF6B6B");
            
            const tooltip = container.append("div")
                .attr("class", "tooltip")
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px");
            
            tooltip.html(`
                <strong>${d.genre}</strong><br/>
                Tracks: ${d.count}
            `);
        })
        .on("mouseout", function() {
            d3.select(this).attr("fill", "#4ECDC4");
            container.selectAll(".tooltip").remove();
        });
    
    // Y-axis
    svg.append("g")
        .call(d3.axisLeft(yScale));
    
    // X-axis
    svg.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale));
    
    // Label
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height + 40)
        .attr("text-anchor", "middle")
        .attr("class", "axis-label")
        .text("Number of Tracks");
}

// 4. Histogram - Track Duration Distribution
function createHistogram() {
    const container = d3.select("#histogram");
    container.html("");
    
    const margin = { top: 20, right: 30, bottom: 50, left: 60 };
    const width = 800 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;
    
    const svg = container.append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);
    
    // Create bins
    const histogram = d3.histogram()
        .value(d => d.duration_minutes)
        .domain([0, 10]) 
        .thresholds(20);
    
    const bins = histogram(filteredData);
    
    // Scales
    const xScale = d3.scaleLinear()
        .domain([0, 10])
        .range([0, width]);
    
    const yScale = d3.scaleLinear()
        .domain([0, d3.max(bins, d => d.length)])
        .range([height, 0]);
    
    // Draw bars
    svg.selectAll("rect")
        .data(bins)
        .enter()
        .append("rect")
        .attr("x", d => xScale(d.x0) + 1)
        .attr("width", d => Math.max(0, xScale(d.x1) - xScale(d.x0) - 1))
        .attr("y", d => yScale(d.length))
        .attr("height", d => height - yScale(d.length))
        .attr("fill", "#6C5CE7")
        .attr("class", "bar")
        .on("mouseover", function(event, d) {
            d3.select(this).attr("fill", "#FFEAA7");
            
            const tooltip = container.append("div")
                .attr("class", "tooltip")
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px");
            
            tooltip.html(`
                <strong>${d.x0.toFixed(1)} - ${d.x1.toFixed(1)} min</strong><br/>
                Tracks: ${d.length}<br/>
                Average: ${d3.mean(d, x => x.duration_minutes).toFixed(2)} min
            `);
        })
        .on("mouseout", function() {
            d3.select(this).attr("fill", "#6C5CE7");
            container.selectAll(".tooltip").remove();
        });
    
    // Axes
    svg.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(xScale));
    
    svg.append("g")
        .call(d3.axisLeft(yScale));
    
    // Labels
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height + 40)
        .attr("text-anchor", "middle")
        .attr("class", "axis-label")
        .text("Track Duration (minutes)");
    
    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2)
        .attr("y", -45)
        .attr("text-anchor", "middle")
        .attr("class", "axis-label")
        .text("Number of Tracks");
}