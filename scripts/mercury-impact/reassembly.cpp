#include <algorithm>
#include <array>
#include <bit>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <numbers>
#include <stdexcept>
#include <string>
#include <vector>

namespace {
constexpr double earth_radius_m = 6.371e6;
constexpr double earth_mass_kg = 5.9722e24;
constexpr double gravity_si = 6.67430e-11;
const double hours_per_unit = std::sqrt(earth_radius_m * earth_radius_m * earth_radius_m /
    (gravity_si * earth_mass_kg)) / 3600;
constexpr double density_unit = earth_mass_kg / (earth_radius_m * earth_radius_m * earth_radius_m);
constexpr double end_hours = 168;
constexpr int free_debris = 2;

struct Vec {
    double x = 0, y = 0, z = 0;
    Vec operator+(Vec b) const { return {x + b.x, y + b.y, z + b.z}; }
    Vec operator-(Vec b) const { return {x - b.x, y - b.y, z - b.z}; }
    Vec operator*(double s) const { return {x * s, y * s, z * s}; }
    Vec& operator+=(Vec b) { x += b.x; y += b.y; z += b.z; return *this; }
    double dot(Vec b) const { return x * b.x + y * b.y + z * b.z; }
    double norm2() const { return dot(*this); }
};

struct Particle {
    Vec position, velocity, acceleration;
    double mass = 0;
    int material = 0, fate = free_debris;
};

struct Body {
    Vec position, velocity, acceleration;
    std::array<double, 4> material{};
    double mass = 0, radius = 0;

    void absorb(const Particle& p) {
        const double combined = mass + p.mass;
        position = (position * mass + p.position * p.mass) * (1 / combined);
        velocity = (velocity * mass + p.velocity * p.mass) * (1 / combined);
        material[p.material] += p.mass;
        mass = combined;
    }

    void update_radius() {
        const double volume = density_unit * ((material[0] + material[2]) / 2700 +
            (material[1] + material[3]) / 7860);
        radius = std::cbrt(0.75 * volume / std::numbers::pi_v<double>);
    }
};

using Bodies = std::array<Body, 2>;
using MaterialFate = std::array<std::array<double, 4>, 3>;

struct Capture {
    size_t particle;
    int body;
    double hours;
    Vec direction;
    double speed;
};

std::vector<Particle> read_checkpoint(const char* path, double& start) {
    std::ifstream in(path);
    std::string version;
    size_t count = 0;
    in >> version >> count >> start;
    if (version != "atlas-mercury-impact-1" || count == 0 || count > 100'000 ||
        !(start > 0 && start < 6)) throw std::runtime_error("Invalid SPH checkpoint header");
    std::vector<Particle> particles(count);
    for (auto& p : particles) {
        in >> p.position.x >> p.position.y >> p.position.z >> p.velocity.x >> p.velocity.y
            >> p.velocity.z >> p.mass >> p.material >> p.fate;
        if (!in || !(p.mass > 0) || p.material < 0 || p.material > 3 || p.fate < 0 || p.fate > 2 ||
            !std::isfinite(p.position.norm2() + p.velocity.norm2())) {
            throw std::runtime_error("Invalid SPH checkpoint particle");
        }
    }
    return particles;
}

void forces(Bodies& bodies, std::vector<Particle>& particles) {
    const Vec r = bodies[1].position - bodies[0].position;
    const double separation = std::sqrt(r.norm2());
    if (separation <= bodies[0].radius + bodies[1].radius) {
        throw std::runtime_error("The two remnants met again during this continuation");
    }
    const Vec direction = r * (1 / (separation * separation * separation));
    bodies[0].acceleration = direction * bodies[1].mass;
    bodies[1].acceleration = direction * -bodies[0].mass;
    for (auto& p : particles) {
        if (p.fate != free_debris) continue;
        p.acceleration = {};
        for (auto& body : bodies) {
            const Vec offset = body.position - p.position;
            const double distance2 = std::max(offset.norm2(), body.radius * body.radius);
            const Vec gravity = offset * (1 / (std::sqrt(distance2) * distance2));
            p.acceleration += gravity * body.mass;
            body.acceleration += gravity * -p.mass;
        }
    }
}

double intersection(Vec before, Vec after, double radius) {
    const Vec step = after - before;
    const double c = before.norm2() - radius * radius;
    if (c <= 0) return 0;
    const double a = step.norm2();
    const double b = before.dot(step);
    const double discriminant = b * b - a * c;
    if (a == 0 || b >= 0 || discriminant < 0) return 2;
    return (-b - std::sqrt(discriminant)) / a;
}

void step(Bodies& bodies, std::vector<Particle>& particles, double hours, double dt,
    std::vector<Capture>& captures) {
    // Kick–drift–kick, with swept surface intersections during the drift.
    std::array<Vec, 2> old_positions, drift_positions;
    std::array<double, 2> radii;
    for (size_t i = 0; i < bodies.size(); ++i) {
        auto& body = bodies[i];
        old_positions[i] = body.position;
        radii[i] = body.radius;
        body.velocity += body.acceleration * (0.5 * dt);
        body.position += body.velocity * dt;
        drift_positions[i] = body.position;
    }

    const size_t previous_captures = captures.size();
    for (size_t i = 0; i < particles.size(); ++i) {
        auto& p = particles[i];
        if (p.fate != free_debris) continue;
        const Vec old_position = p.position;
        p.velocity += p.acceleration * (0.5 * dt);
        p.position += p.velocity * dt;
        const double first = intersection(old_position - old_positions[0],
            p.position - drift_positions[0], radii[0]);
        const double second = intersection(old_position - old_positions[1],
            p.position - drift_positions[1], radii[1]);
        if (std::min(first, second) > 1) continue;
        p.fate = first <= second ? 0 : 1;
        const double hit = std::min(first, second);
        const Vec begin = old_position - old_positions[p.fate];
        const Vec end = p.position - drift_positions[p.fate];
        const Vec contact = begin + (end - begin) * hit;
        const double magnitude = std::sqrt(contact.norm2());
        const Vec direction = magnitude > 1e-10 ? contact * (1 / magnitude) : Vec{1, 0, 0};
        const double speed = std::sqrt((p.velocity - bodies[p.fate].velocity).norm2());
        captures.push_back({i, p.fate, hours + dt * hours_per_unit * hit, direction, speed});
        bodies[p.fate].absorb(p);
    }
    if (captures.size() > previous_captures) for (auto& body : bodies) body.update_radius();
    forces(bodies, particles);
    for (auto& body : bodies) body.velocity += body.acceleration * (0.5 * dt);
    for (auto& p : particles) if (p.fate == free_debris) p.velocity += p.acceleration * (0.5 * dt);
}

Vec momentum(const Bodies& bodies, const std::vector<Particle>& particles) {
    Vec result;
    for (const auto& body : bodies) result += body.velocity * body.mass;
    for (const auto& p : particles) if (p.fate == free_debris) result += p.velocity * p.mass;
    return result;
}

MaterialFate mass_by_fate(const std::vector<Particle>& particles) {
    MaterialFate result{};
    for (const auto& p : particles) result[p.fate][p.material] += p.mass;
    return result;
}

void write_masses(std::ostream& out, const MaterialFate& masses) {
    out << '[';
    for (size_t fate = 0; fate < masses.size(); ++fate) {
        out << (fate == 0 ? "[" : ", [");
        for (size_t i = 0; i < masses[fate].size(); ++i) {
            out << (i == 0 ? "" : ", ") << masses[fate][i];
        }
        out << ']';
    }
    out << ']';
}

void write_position(std::ostream& out, Vec position) {
    for (double coordinate : {position.x, position.y, position.z}) {
        const auto value = std::bit_cast<uint32_t>(static_cast<float>(coordinate));
        for (int shift = 0; shift < 32; shift += 8) out.put(static_cast<char>((value >> shift) & 255));
    }
}

struct Sample {
    double hours;
    Bodies bodies;
    MaterialFate masses;
};

void write_sample(std::ostream& out, const Bodies& bodies, const std::vector<Particle>& particles) {
    for (const auto& p : particles) out.put(static_cast<char>(p.fate));
    for (const auto& p : particles) {
        write_position(out, p.fate == free_debris ? p.position : bodies[p.fate].position);
    }
}

void write_metadata(const std::string& base, size_t count, const std::vector<Sample>& samples,
    std::vector<Capture>& captures, double momentum_drift) {
    std::ofstream out(base + ".json");
    out << std::setprecision(10) << "{\n  \"version\": 2,\n  \"particleCount\": " << count
        << ",\n  \"capturedParticles\": " << captures.size() << ",\n  \"momentumDrift\": " << momentum_drift
        << ",\n  \"captures\": [";
    std::ranges::sort(captures, {}, &Capture::hours);
    for (size_t i = 0; i < captures.size(); ++i) {
        const auto& hit = captures[i];
        out << (i == 0 ? "\n" : ",\n") << "    {\"particle\": " << hit.particle
            << ", \"body\": " << hit.body << ", \"hours\": " << hit.hours
            << ", \"direction\": [" << hit.direction.x << ", " << hit.direction.y << ", "
            << hit.direction.z << "], \"speedKmS\": "
            << hit.speed * earth_radius_m / (hours_per_unit * 3.6e6) << '}';
    }
    out << "\n  ],\n  \"samples\": [";
    for (size_t i = 0; i < samples.size(); ++i) {
        const auto& sample = samples[i];
        out << (i > 0 ? ",\n" : "\n") << "    {\"hours\": " << sample.hours << ", \"bodies\": [";
        for (size_t j = 0; j < sample.bodies.size(); ++j) {
            const auto& body = sample.bodies[j];
            if (j > 0) out << ", ";
            out << "{\"center\": [" << body.position.x << ", " << body.position.y << ", "
                << body.position.z << "], \"radius\": " << body.radius << "}";
        }
        out << "], \"massEarthByFateAndMaterial\": ";
        write_masses(out, sample.masses);
        out << '}';
    }
    out << "\n  ]\n}\n";
    if (!out) throw std::runtime_error("Could not write reassembly metadata");
}
} // namespace

int main(int argc, char** argv) {
    try {
        if (argc != 3) throw std::runtime_error("Usage: mercury-impact-reassembly CHECKPOINT OUTPUT_BASENAME");
        double clock = 0;
        auto particles = read_checkpoint(argv[1], clock);
        Bodies bodies;
        for (const auto& p : particles) if (p.fate != free_debris) bodies[p.fate].absorb(p);
        for (auto& body : bodies) {
            if (!(body.mass > 0)) throw std::runtime_error("Reassembly requires two bound remnants");
            body.update_radius();
        }

        const std::string output = argv[2];
        std::ofstream binary(output + ".bin", std::ios::binary);
        std::vector<Capture> captures;
        std::vector<Sample> samples;
        const auto save = [&] {
            samples.push_back({clock, bodies, mass_by_fate(particles)});
            write_sample(binary, bodies, particles);
        };
        save();
        const Vec initial_momentum = momentum(bodies, particles);
        forces(bodies, particles);
        std::vector<double> times;
        for (int i = 1; i <= 16; ++i) times.push_back(std::lerp(clock, 6.0, i / 16.0));
        for (int hour = 7; hour <= 24; ++hour) times.push_back(hour);
        for (int hour = 27; hour <= 48; hour += 3) times.push_back(hour);
        for (int hour = 54; hour <= end_hours; hour += 6) times.push_back(hour);
        for (double target : times) {
            while (target - clock > 1e-10) {
                const double dt_hours = std::min(target - clock, 20.0 / 3600);
                step(bodies, particles, clock, dt_hours / hours_per_unit, captures);
                clock += dt_hours;
            }
            clock = target;
            save();
        }
        if (!binary) throw std::runtime_error("Could not write reassembly snapshots");
        const double drift = std::sqrt((momentum(bodies, particles) - initial_momentum).norm2());
        if (drift > 1e-6) throw std::runtime_error("Reassembly exceeded its momentum tolerance");
        write_metadata(output, particles.size(), samples, captures, drift);
        std::cerr << captures.size() << " debris particles accreted by +" << clock
            << " h, momentum drift " << drift << " in Earth units\n";
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
