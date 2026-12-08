use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VectorPoint2D {
    pub id: String,
    pub label: String,
    pub cluster: String,
    pub x: f64,
    pub y: f64,
    pub score: f64,
    pub dim: usize,
    pub preview: Vec<f32>,
}

/// Computes a fast 2-component PCA projection (power iteration on centered covariance)
/// so high-dimensional HawDB raw embeddings can be visualized in 2D space.
pub fn project_vectors_2d(vectors: &[Vec<f32>]) -> Vec<(f64, f64)> {
    let n = vectors.len();
    if n == 0 {
        return Vec::new();
    }
    let d = vectors[0].len();
    if d == 0 {
        return vec![(0.0, 0.0); n];
    }

    let mut mean = vec![0.0_f64; d];
    for v in vectors {
        for (j, &val) in v.iter().enumerate() {
            mean[j] += val as f64;
        }
    }
    for m in &mut mean {
        *m /= n as f64;
    }

    let centered: Vec<Vec<f64>> = vectors
        .iter()
        .map(|v| v.iter().enumerate().map(|(j, &val)| val as f64 - mean[j]).collect())
        .collect();

    let pc1 = power_iteration(&centered, d, None, 24);
    let pc2 = power_iteration(&centered, d, Some(&pc1), 24);

    let mut coords: Vec<(f64, f64)> = centered
        .iter()
        .map(|row| (dot(row, &pc1), dot(row, &pc2)))
        .collect();

    let max_abs_x = coords.iter().map(|(x, _)| x.abs()).fold(1e-9_f64, f64::max);
    let max_abs_y = coords.iter().map(|(_, y)| y.abs()).fold(1e-9_f64, f64::max);
    for (x, y) in &mut coords {
        *x /= max_abs_x;
        *y /= max_abs_y;
    }
    coords
}

fn dot(a: &[f64], b: &[f64]) -> f64 {
    a.iter().zip(b.iter()).map(|(x, y)| x * y).sum()
}

fn power_iteration(
    centered: &[Vec<f64>],
    d: usize,
    orthogonal_to: Option<&[f64]>,
    iters: usize,
) -> Vec<f64> {
    let mut w: Vec<f64> = (0..d)
        .map(|i| (((i * 31 + 17) % 97) as f64 / 97.0) - 0.5)
        .collect();
    normalize(&mut w);

    for _ in 0..iters {
        let mut next = vec![0.0_f64; d];
        for row in centered {
            let proj = dot(row, &w);
            for j in 0..d {
                next[j] += proj * row[j];
            }
        }
        if let Some(prev) = orthogonal_to {
            let overlap = dot(&next, prev);
            for j in 0..d {
                next[j] -= overlap * prev[j];
            }
        }
        normalize(&mut next);
        w = next;
    }
    w
}

fn normalize(v: &mut [f64]) {
    let norm = v.iter().map(|x| x * x).sum::<f64>().sqrt();
    if norm > 1e-12 {
        for x in v.iter_mut() {
            *x /= norm;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projects_vectors_into_normalized_bounds() {
        let input = vec![
            vec![1.0, 0.0, 0.0, 0.2],
            vec![0.9, 0.1, 0.0, 0.1],
            vec![-1.0, 0.0, 0.5, -0.2],
            vec![-0.8, -0.2, 0.4, -0.1],
        ];
        let pts = project_vectors_2d(&input);
        assert_eq!(pts.len(), 4);
        for (x, y) in pts {
            assert!((-1.0001..=1.0001).contains(&x));
            assert!((-1.0001..=1.0001).contains(&y));
        }
    }
}
